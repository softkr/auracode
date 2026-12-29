import type { PiEventWriter } from '@mavis/agent-core/pi-turn-runner';
import {
  MsgType,
  RespDataType,
  ToolCallStatus,
  type AgentMessage,
  type RespData,
  type ToolCall,
} from '@mavis/agent-core/protocol/agent-message';
import { KeyedOperationLane } from '@mavis/shared/keyed-operation-lane';
import { RuntimeEventStatus, RuntimeEventType, type IRuntimeEvent } from '@mavis/protocol';

export interface GatewayOutputOptions {
  /** Set only by the host's final authorized PTC catalog. */
  readonly ptcEnabled?: boolean;
}

/**
 * 게이트웨이 모드의 이번 턴 이벤트 출구: Pi의 프레임을 생성 순서대로 그대로 내려보낸다(콘텐츠 심사는 모델 게이트웨이에서 끝나며 클라이언트는 심사용 버퍼링을 하지 않음).
 * 로컬 심사 모드는 `output/output-safety-event-writer.ts`를 쓴다.
 * 또한 assistant 메시지마다 이미 표시한 텍스트와 메시지 id를 기록한다: 사용자가 중단하면 이에 따라 표시된 부분을 DB에 저장하고,
 * 게이트웨이가 어떤 답변을 반려하면 이에 따라 그 메시지가 표시된 적이 있는지, 철회가 필요한지 판단한다.
 * `block()` 이후의 프레임(Pi의 종료 상태 프레임 포함)은 모두 버리며, runner가 반려 결과에 따라 마무리한다.
 */
export class GatewayOutputEventWriter implements PiEventWriter {
  blocked = false;

  private readonly deliveryLane = new KeyedOperationLane<'delivery'>();
  private displayedThinking = '';
  private displayedContent = '';
  private displayedMsgId: string | undefined;
  private readonly messageIds = new Set<string>();
  /** 프레임을 내려보낸 뒤 화면에서 다시 거둔 메시지(반려되었거나 선점으로 폐기). */
  private readonly withdrawnMessageIds = new Set<string>();
  private readonly discardedMessageIds = new Set<string>();
  private deliveryTail: Promise<void> = Promise.resolve();
  private deliveryFailure: { readonly error: unknown } | undefined;
  private readonly ptcParentIds = new Set<string>();
  private ptcChildObserved = false;

  constructor(
    private readonly inner: PiEventWriter,
    private readonly options: GatewayOutputOptions = {},
  ) {}

  /** 가장 최근 assistant 메시지에서 이미 표시한 내용(사용자 중단 시 DB 저장용). */
  getApprovedPartial(): {
    readonly thinking: string;
    readonly content: string;
    readonly msgId: string | undefined;
  } {
    return {
      thinking: this.displayedThinking,
      content: this.displayedContent,
      msgId: this.displayedMsgId,
    };
  }

  /** 이번 턴에 프레임을 내려보낸 assistant 메시지 id. */
  getAttemptMessageIds(): readonly string[] {
    return [...this.messageIds];
  }

  /** 이 메시지의 프레임이 하나라도 내려간 적이 있는지 여부. 게이트웨이가 상류 응답 전에 반려하면 메시지 id는 어떤 프레임에도 나타나지 않는다. */
  hasMessage(messageId: string): boolean {
    return this.messageIds.has(messageId);
  }

  /**
   * 반려된 메시지는 더는 "표시된 부분"으로 치지 않으므로, 이후 사용자가 중단해도 DB에 저장할 수 없고, 이번 턴에 남긴 내용으로도 치지 않는다.
   * 그 id는 여전히 이번 턴 메시지에 남아 턴 전체를 철회할 때 함께 거둔다.
   */
  forgetMessage(messageId: string): void {
    this.withdrawnMessageIds.add(messageId);
    if (this.displayedMsgId !== messageId) return;
    this.displayedMsgId = undefined;
    this.displayedThinking = '';
    this.displayedContent = '';
  }

  /**
   * 선점된 답변은 폐기: 이후에 도착하는 이 메시지의 프레임은 모두 버리고 표시된 부분으로도 치지 않는다. 이미 내려간 프레임은 여기서 거두지 않으며,
   * 철회 이벤트는 호출자가 같은 대기열로 따로 보낸다.
   */
  discardPendingMessage(messageId: string): void {
    if (!messageId || this.discardedMessageIds.has(messageId)) return;
    this.discardedMessageIds.add(messageId);
    this.forgetMessage(messageId);
  }

  /** 이 한 건 외에, 이번 턴에 프레임을 내려보냈고 거두지 않은 메시지(도구 호출, 이전 답변)가 더 있는지 여부. */
  hasKeptMessageOtherThan(messageId: string): boolean {
    for (const id of this.messageIds) {
      if (id !== messageId && !this.withdrawnMessageIds.has(id)) return true;
    }
    return false;
  }

  hasPtcChildCalls(): boolean {
    return this.ptcChildObserved;
  }

  async pushRuntime(event: IRuntimeEvent): Promise<void> {
    await this.deliveryLane.run('delivery', () => this.deliverRuntime(event));
    await this.drain();
  }

  async appendEvents(events: IRuntimeEvent[]): Promise<void> {
    for (const event of events) {
      await this.pushRuntime(event);
      await yieldToEventLoop();
    }
  }

  async drain(): Promise<void> {
    await this.deliveryTail;
    if (this.deliveryFailure) throw this.deliveryFailure.error;
  }

  block(): void {
    this.blocked = true;
  }

  private async deliverRuntime(event: IRuntimeEvent): Promise<void> {
    const ptc = this.ptcLifecycleChunk(event);
    if (ptc) {
      await this.deliverPtcLifecycle(event, ptc);
      return;
    }
    if (this.blocked || this.isDiscardedMessageEvent(event)) return;
    this.recordDisplayed(event);
    this.scheduleDelivery(() =>
      isTerminalEvent(event) ? this.inner.pushRuntime(event) : this.inner.appendEvents([event]),
    );
  }

  private isDiscardedMessageEvent(event: IRuntimeEvent): boolean {
    if (this.discardedMessageIds.size === 0 || event.type !== RuntimeEventType.STREAM_RESP) {
      return false;
    }
    const messageId = responseMessageId(parseStreamResp(event));
    return messageId !== undefined && this.discardedMessageIds.has(messageId);
  }

  private ptcLifecycleChunk(
    event: IRuntimeEvent,
  ): NonNullable<RespData['agent_message_chunk']> | undefined {
    if (this.options.ptcEnabled !== true || event.type !== RuntimeEventType.STREAM_RESP)
      return undefined;
    const response = parseStreamResp(event);
    const chunk =
      response?.type === RespDataType.AgentMessageChunk ? response.agent_message_chunk : undefined;
    return chunk?.tool_calls?.some(isPtcLifecycleCall) ? chunk : undefined;
  }

  private async deliverPtcLifecycle(
    event: IRuntimeEvent,
    chunk: NonNullable<RespData['agent_message_chunk']>,
  ): Promise<void> {
    const calls = (chunk.tool_calls ?? []).filter(isPtcLifecycleCall);
    if (this.blocked) {
      // 이번 턴은 반려 결과에 따라 이미 마무리했으므로 새 하위 작업을 받을 수 없다.
      if (calls.some((call) => call.tool_call_status === ToolCallStatus.Start)) {
        throw new Error(
          'PTC start delivery arrived after the turn was stopped; no child operation was admitted.',
        );
      }
      return;
    }
    this.registerPtcCalls(calls);
    if (chunk.msg_id) this.messageIds.add(chunk.msg_id);
    const lifecycleChunk = { ...chunk, tool_calls: calls };
    delete lifecycleChunk.msg_content;
    delete lifecycleChunk.thinking_content;
    await this.queueDelivery(() =>
      this.inner.appendEvents([
        {
          ...event,
          payload: {
            ...event.payload,
            stream_resp: JSON.stringify({
              type: RespDataType.AgentMessageChunk,
              agent_message_chunk: lifecycleChunk,
            }),
          },
        },
      ]),
    );
  }

  private registerPtcCalls(calls: readonly ToolCall[]): void {
    for (const call of calls) {
      if (call.parent_tool_call_id && !this.ptcParentIds.has(call.parent_tool_call_id)) {
        throw new Error('PTC child delivery has no acknowledged parent start.');
      }
      if (
        !call.parent_tool_call_id &&
        call.tool_name === 'run_code' &&
        call.tool_call_status === ToolCallStatus.Start
      ) {
        this.ptcParentIds.add(call.tool_call_id);
      }
      if (call.parent_tool_call_id && call.tool_call_status === ToolCallStatus.Start)
        this.ptcChildObserved = true;
    }
  }

  private recordDisplayed(event: IRuntimeEvent): void {
    if (event.type !== RuntimeEventType.STREAM_RESP) return;
    const response = parseStreamResp(event);
    if (response?.type === RespDataType.AgentMessageChunk && response.agent_message_chunk) {
      this.recordDisplayedText(response.agent_message_chunk, false);
    } else if (
      response?.type === RespDataType.AgentMessage &&
      response.agent_message &&
      response.agent_message.msg_type !== MsgType.SystemEvent
    ) {
      this.recordDisplayedText(response.agent_message, true);
    }
  }

  private recordDisplayedText(
    message: Pick<
      AgentMessage,
      'msg_id' | 'thinking_content' | 'msg_content' | 'msg_content_source'
    >,
    isFinal: boolean,
  ): void {
    if (message.msg_id && message.msg_id !== this.displayedMsgId) {
      this.displayedMsgId = message.msg_id;
      this.displayedThinking = '';
      this.displayedContent = '';
      this.messageIds.add(message.msg_id);
    }
    if (message.thinking_content) {
      this.displayedThinking = isFinal
        ? message.thinking_content
        : this.displayedThinking + message.thinking_content;
    }
    if (message.msg_content && message.msg_content_source !== 'system_error') {
      this.displayedContent = isFinal
        ? message.msg_content
        : this.displayedContent + message.msg_content;
    }
  }

  private queueDelivery(operation: () => void | Promise<void>): Promise<void> {
    const delivery = this.deliverAfter(this.deliveryTail, operation);
    this.deliveryTail = this.captureDeliveryFailure(delivery);
    return delivery;
  }

  private scheduleDelivery(operation: () => void | Promise<void>): void {
    const delivery = this.deliverAfter(this.deliveryTail, operation);
    this.deliveryTail = this.captureDeliveryFailure(delivery);
  }

  private async deliverAfter(
    previous: Promise<void>,
    operation: () => void | Promise<void>,
  ): Promise<void> {
    await previous;
    if (this.deliveryFailure) throw this.deliveryFailure.error;
    await operation();
  }

  private async captureDeliveryFailure(delivery: Promise<void>): Promise<void> {
    try {
      await delivery;
    } catch (error) {
      this.deliveryFailure ??= { error };
    }
  }
}

function isPtcLifecycleCall(call: ToolCall): boolean {
  return (
    (call.tool_name === 'run_code' || Boolean(call.parent_tool_call_id)) &&
    (call.tool_call_status === ToolCallStatus.Start ||
      call.tool_call_status === ToolCallStatus.Finished ||
      call.tool_call_status === ToolCallStatus.Failed)
  );
}

function responseMessageId(response: RespData | undefined): string | undefined {
  if (response?.type === RespDataType.AgentMessageChunk)
    return response.agent_message_chunk?.msg_id;
  if (response?.type === RespDataType.AgentMessage) return response.agent_message?.msg_id;
  return undefined;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function parseStreamResp(event: IRuntimeEvent): RespData | undefined {
  const raw = event.payload?.stream_resp;
  if (typeof raw !== 'string' || raw.length === 0) return undefined;
  try {
    return JSON.parse(raw) as RespData;
  } catch {
    return undefined;
  }
}

function isTerminalEvent(event: IRuntimeEvent): boolean {
  if (event.type !== RuntimeEventType.SESSION_STATUS) return false;
  return [
    RuntimeEventStatus.COMPLETED,
    RuntimeEventStatus.FAILED,
    RuntimeEventStatus.ABORTED,
  ].includes(event.payload?.status as RuntimeEventStatus);
}
