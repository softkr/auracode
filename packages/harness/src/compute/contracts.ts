/**
 * Compute 추상화: harness core는 인터페이스와 capabilities만 보며 compute의 구체 형태를 알지 못한다.
 *
 * 설계 §5.4의 인터페이스 묶음을 글자 그대로 옮겼다. `ByteRange` / `ExecOptions` / `ExecResult`는 설계 본문이 참조만 하고
 * 정의하지 않아 이 파일에서 보충한다(각 주석 참고). 필요할 때 내려보내기(PendingIngress)는 클라우드만 필요하며
 * cloud-harness-server의 run compute 관문이 구현하고 harness 계약에는 없다.
 *
 * 형태별 구현:
 *   local-machine(데스크톱 in-process): fs = physical-fs, process = srt-macos 샌드박스, transfer = 로컬 HTTP 다운로드 / 업로드
 *   cloud-sandbox: 세 능력 모두 SC 인터페이스를 거치며 경로는 harness → AS /harness/compute/* → SC → pyworker → ComputePod
 *     fs       = SandboxControlFileSystem(SC 파일 RPC: StatFile / ReadFile / WriteFile / ListDir / ...)
 *     process  = SandboxControlProcess（exec = ExecShell；spawnBackground = ShellJob）
 *     transfer = SandboxControlTransfer（SC DownloadFiles / UploadFiles）
 *     envd는 SC의 내부 구현이며 어떤 인터페이스에도 나타나지 않는다
 *   데스크톱 remote: fs / process / transfer = Compute Bridge 클라이언트(역방향 WSS)
 */

/** 리터럴 유니언. sandbox-backend-seam ADR에 맞춘다. */
export type ComputeKind = 'cloud-sandbox' | 'local-machine' | 'none';

export interface ComputeEnvironment {
  readonly kind: ComputeKind;
  /** 클라우드 = session의 envOwner(sandbox_id가 아니며 ComputePod는 AS가 호출마다 해석), 로컬 = 'local'. */
  readonly id: string;
  /** 좁히기만 가능하고 넓힐 수 없다. */
  readonly capabilities: ComputeCapabilities;
  /** /workspace를 더는 고정하지 않는다. */
  readonly workspace: WorkspaceLayout;
  /** kind = 'none'이면 생략. */
  readonly fs?: ComputeFileSystem;
  readonly process?: ComputeProcess;
  /** compute와 객체 저장소 사이의 대용량 파일 전송(사전 서명 URL). */
  readonly transfer?: ComputeTransfer;
  /** 도구 호출이 끝날 때마다 하는 정리(ADR 두 단계 정리 중 하나). */
  onInvocationEnd(): Promise<void>;
}

export interface WorkspaceLayout {
  /** agent에게 보이는 작업 공간: 클라우드는 보통 /workspace, 데스크톱은 사용자 프로젝트 디렉터리. */
  readonly root: string;
  /** harness가 쓰는 agent에게 보이는 상태. 예: <root>/.mavis. */
  readonly stateDir: string;
  readonly home?: string;
}

export interface ComputeCapabilities {
  readonly fileSystem: boolean;
  readonly shell: boolean;
  /** cloud-sandbox는 true(SC ShellJob). */
  readonly backgroundProcess: boolean;
  /** cloud-sandbox는 false: exec가 끝날 때 onData를 한 번에 콜백하며, 백그라운드 프로세스는 offset으로 출력을 읽는다. */
  readonly streamingOutput: boolean;
  /** 사전 서명 URL 전송을 지원한다. false면 harness가 fs.writeFile 분할 쓰기로 되돌아간다. */
  readonly transfer: boolean;
  readonly network: 'unrestricted' | 'policy' | 'none';
  /** computer use / 브라우저. local-machine만 true일 수 있다. */
  readonly gui: boolean;
  readonly separatesOutputStreams: boolean;
}

export interface FileStat {
  readonly path: string;
  readonly type: 'file' | 'dir' | 'symlink';
  readonly size: number;
  readonly mtimeMs: number;
  /** 파일에만 있다. edit / write의 낙관적 동시성 검증에 쓴다. */
  readonly sha256?: string;
}

/**
 * 설계에 정의가 없어 이 파일에서 보충한다: `offset`부터 `length` 바이트를 읽는다. `length`를 생략하면 파일 끝까지 읽되
 * 한 번은 여전히 8MB 상한을 따른다.
 */
export interface ByteRange {
  readonly offset: number;
  readonly length?: number;
}

export interface ReadFileChunk {
  readonly content: Uint8Array;
  /** 파일 끝까지 읽었다. compute가 eof를 반환하지 않으면 끝에 도달한 것으로 처리한다. */
  readonly eof: boolean;
  /** 하위 읽기가 함께 반환하는 대상 파일 stat(심볼릭 링크를 따라간 뒤). 지원하지 않는 호스트는 생략할 수 있다. */
  readonly stat?: FileStat;
}

export interface ComputeFileSystem {
  stat(path: string, opts?: { sha256?: boolean }): Promise<FileStat | null>;
  /** 한 번의 상한은 8MB이며 큰 파일은 range로 나눈다. */
  readFile(path: string, opts?: { range?: ByteRange }): Promise<Uint8Array>;
  /**
   * 선택적 복합 읽기: 왕복 한 번으로 구간 바이트, eof, 대상 파일 stat을 함께 가져온다(cloud-sandbox HarnessReadFile이 기본 지원).
   * 구현하지 않으면 호출자가 stat + readFile로 되돌아간다.
   */
  readFileChunk?(path: string, opts?: { range?: ByteRange }): Promise<ReadFileChunk>;
  writeFile(
    path: string,
    data: Uint8Array,
    opts?: { mkdirp?: boolean; ifMatchSha256?: string; mode?: number },
  ): Promise<FileStat>;
  readdir(
    path: string,
    opts?: { recursive?: boolean; maxEntries?: number; exclude?: readonly string[] },
  ): Promise<ReadDirResult>;
  mkdir(path: string, opts?: { recursive?: boolean }): Promise<void>;
  rename(from: string, to: string, opts?: { overwrite?: boolean }): Promise<void>;
  realpath(path: string): Promise<string>;
  remove(path: string, opts?: { recursive?: boolean }): Promise<void>;
  /** 일괄 sha256 + md5. 왕복 한 번. */
  digest(paths: readonly string[]): Promise<readonly FileDigest[]>;
}

export interface ReadDirResult {
  readonly entries: readonly FileStat[];
  readonly truncated: boolean;
}

export interface FileDigest {
  readonly path: string;
  readonly size?: number;
  readonly sha256?: string;
  readonly md5?: string;
  readonly error?: string;
}

/**
 * 설계에 정의가 없어 이 파일에서 보충한다. 설계 주석은 「cwd / env / timeout / signal / onData」다.
 * stdin은 지원하지 않는다. `streamingOutput = false`면 onData는 명령이 끝난 뒤 한 번에 콜백한다.
 */
export interface ExecOptions {
  /** 생략하면 `workspace.root`. */
  readonly cwd?: string;
  /** 여기에 나열한 변수만 주입하며 harness 프로세스의 환경은 상속하지 않는다. */
  readonly env?: Readonly<Record<string, string>>;
  /** 명령 시간 초과. 생략하면 compute가 정한다(cloud-sandbox는 60s). */
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly onData?: (chunk: Uint8Array, stream: 'stdout' | 'stderr') => void;
}

/** 설계에 정의가 없어 이 파일에서 보충한다: 백그라운드 명령은 이를 시작한 turn과 tool call도 함께 가진다(클라우드는 background task에 기록). */
export interface BackgroundSpawnOptions extends ExecOptions {
  readonly turnId?: string;
  readonly toolCallId?: string;
  /**
   * 누가 요청한 백그라운드 프로세스인지(데스크톱 metadata.executionMode에 맞춤): bash `run_in_background`는
   * explicit_background, 관리형 전면 실행은 managed_foreground.
   */
  readonly executionMode?: 'explicit_background' | 'managed_foreground';
  /** 모델이 준 bash description(명령과 다를 때만 있음). 클라우드는 background task의 표시 이름으로 쓴다. */
  readonly description?: string;
}

/** 설계에 정의가 없어 이 파일에서 보충한다. 필드는 SC ExecResult에 맞춘다. */
export interface ExecResult {
  /** 시간 초과나 신호로 종료되면 null. */
  readonly exitCode: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
  /** 출력이 compute 상한(cloud-sandbox는 8MB)을 넘어 잘렸다. */
  readonly outputTruncated: boolean;
  readonly durationMs: number;
}

export interface ComputeProcess {
  /** cwd / env / timeout / signal / onData。 */
  exec(command: string, opts: ExecOptions): Promise<ExecResult>;
  /** backgroundProcess = true일 때만 제공한다. */
  spawnBackground?(command: string, opts: BackgroundSpawnOptions): Promise<BackgroundProcessHandle>;
}

export type BackgroundPromoteOptions =
  | { readonly mode: 'auto_promoted'; readonly startedAtMs: number }
  | {
      readonly mode: 'managed_foreground';
      readonly startedAtMs: number;
      readonly settledStatus: 'succeeded' | 'failed';
      readonly delivered: true;
    };

export interface BackgroundProcessHandle {
  /** 모델에 넘기는 백그라운드 작업 id. task_output / task_stop에 바로 쓸 수 있다. 클라우드의 임시 전면 핸들은 승격 전까지 fg.<sessionId>.<nonce>다. */
  readonly id: string;
  status(): Promise<{ state: 'running' | 'exited' | 'killed' | 'timeout'; exitCode?: number }>;
  readOutput(
    offset: number,
    limitBytes?: number,
  ): Promise<{ chunk: string; nextOffset: number; truncated: boolean }>;
  stop(reason?: string): Promise<void>;
  /** 아직 백그라운드 작업 테이블에 쓰지 않은 임시 전면 핸들을 지연 저장해 정식 백그라운드 작업으로 승격하고, 정식 task_id를 반환한다. */
  promote?(promoteOpts: BackgroundPromoteOptions): Promise<string>;
}

/** compute와 객체 저장소 사이의 대용량 파일 전송. harness는 URL만 발급하며(단일 객체, 짧은 TTL) 바이트는 harness / AS / SC를 거치지 않는다. */
export interface ComputeTransfer {
  /** compute가 사전 서명 GET으로 내려받아 sha256 / size를 검증한 뒤 원자적으로 저장한다(같은 디렉터리의 임시 파일 + rename). */
  download(
    items: readonly DownloadItem[],
    opts?: DownloadOptions,
  ): Promise<readonly TransferResult[]>;
  /** compute가 사전 서명 PUT으로 올린다. URL에 Content-MD5를 서명하면, digest 이후에 수정된 파일은 OSS가 거부한다. */
  upload(items: readonly UploadItem[], opts?: TransferOptions): Promise<readonly TransferResult[]>;
}

export interface DownloadItem {
  readonly url: string;
  readonly path: string;
  readonly sha256: string;
  readonly size: number;
  readonly mode?: number;
}

export interface UploadItem {
  readonly path: string;
  readonly url: string;
  readonly contentMd5?: string;
  readonly contentType?: string;
}

export interface TransferOptions {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly concurrency?: number;
}

export interface DownloadOptions extends TransferOptions {
  /** 반드시 대상과 같은 파일 시스템에 있어야 한다. */
  readonly stagingDir?: string;
  /** 모두 내려받아 검증을 통과한 뒤에야 교체를 시작한다(단말-클라우드 협업 저장용). */
  readonly allOrNothing?: boolean;
}

export interface TransferResult {
  readonly path: string;
  readonly ok: boolean;
  readonly sha256?: string;
  readonly size?: number;
  readonly error?: 'checksum_mismatch' | 'http_error' | 'timeout' | 'path_rejected';
}
