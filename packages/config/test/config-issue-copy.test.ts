import { describe, expect, it } from 'vitest';

import {
  configIssuesLostFile,
  configIssuesLostKinds,
  describeConfigNotice,
} from '../src/config-issue-copy.js';

const PATH = '/data/config.yaml';
const missing = { kind: 'missing' as const, message: 'config.yaml was deleted; all settings use defaults' };

describe('config issue notice copy', () => {
  it('says settings were lost when the deleted file was not replaced', () => {
    const notice = describeConfigNotice([missing], 'ko', PATH);
    expect(notice.summary).toBe('config.yaml의 설정이 사라져 Aura Code를 기본값으로 시작했습니다.');
    expect(notice.footer).toContain(`${PATH} 또는 설정에서 다시 구성할 수 있습니다`);
  });

  it('does not claim defaults are in use once a replacement file is in use', () => {
    const issues = [{ ...missing, fileInUse: true }];
    const notice = describeConfigNotice(issues, 'ko', PATH);
    expect(configIssuesLostFile(issues)).toBe(false);
    expect(notice.summary).toBe('config.yaml이 삭제된 적이 있어 Aura Code가 그 뒤에 새로 작성된 설정을 사용 중입니다.');
    expect(notice.lines[0]).toContain('그 뒤에 새로 작성된 설정을 사용 중입니다');
    expect(`${notice.summary}${notice.lines.join('')}`).not.toMatch(/기본값을 적용|기본값으로 시작|수정하지 않았습니다/);
    expect(configIssuesLostKinds(issues)).toEqual({ missing: true });
  });

  it('lists only lost-settings kinds for acknowledgement', () => {
    expect(
      configIssuesLostKinds([
        { kind: 'invalid_section', section: 'sandbox', message: 'x' },
        { kind: 'empty', message: 'x' },
      ]),
    ).toEqual({ empty: true });
    expect(configIssuesLostKinds([{ kind: 'invalid_yaml', message: 'x' }])).toEqual({});
  });

  it('says plugins are limited when the whole file fell back', () => {
    const [line] = describeConfigNotice(
      [{ kind: 'invalid_yaml', line: 4, message: 'x', failClosed: true }],
      'ko',
      PATH,
    ).lines;
    expect(line).toBe('파일이 올바른 YAML이 아니어서(4행) 모든 설정에 기본값을 적용했습니다. 플러그인 비활성화 목록을 읽을 수 없어 이번에는 플러그인을 불러오지 않습니다');
  });

  it('says what replaced a section that failed closed, and only then', () => {
    const notice = describeConfigNotice(
      [
        { kind: 'invalid_section', section: 'plugins', message: 'x', failClosed: true },
        { kind: 'invalid_section', section: 'skillEvolve', message: 'y', failClosed: true },
        { kind: 'invalid_section', section: 'browser', message: 'z', failClosed: true },
        // Not reported as failed closed: the copy must not claim it by name.
        { kind: 'invalid_section', section: 'plugins', message: 'w' },
      ],
      'ko',
      PATH,
    );
    expect(notice.lines).toEqual([
      'plugins를 읽을 수 없어 이번에는 플러그인을 불러오지 않습니다: x',
      'skillEvolve 설정에 오류가 있어 이번에는 껐습니다: y',
      'browser에 오류가 있어 이번에는 사용하지 않습니다: z',
      'plugins에 기본값을 적용했습니다: w',
    ]);
  });
});
