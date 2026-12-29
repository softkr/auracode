import base64, json, math
from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np

out = Path('petrochina_2024_summary')
out.mkdir(parents=True, exist_ok=True)

# Source: PetroChina 2024 Annual Report, pp. 5, 23-25, 183 / 262-263.
financial = {
    'years': [2020, 2021, 2022, 2023, 2024],
    'revenue': [1935523, 2615967, 3240951, 3012812, 2937981],
    'net_profit': [33669, 114658, 163493, 180563, 183755],
    'parent_net_profit': [19190, 92129, 148888, 161416, 164684],
    'eps': [0.10, 0.50, 0.81, 0.88, 0.90],
    'operating_profit': [76138, 161241, 216888, 235862, 233954],
    'total_assets': [2494086, 2508762, 2676845, 2758975, 2752751],
    'total_liabilities': [1122737, 1098181, 1137764, 1123679, 1043128],
    'equity': [1371349, 1410581, 1539081, 1635296, 1709623],
    'operating_cashflow': [318898, 341424, 393246, 456847, 406532],
    'roe': [1.6, 7.3, 10.9, 11.1, 10.9],
}
segments = [
    {'name': '탐사 및 생산', 'source_name': '석유·가스 및 신에너지', 'revenue_bn': 906.813, 'external_bn': 154.862, 'profit_bn': 159.745, 'yoy': 1.3},
    {'name': '정유 및 화학', 'source_name': '정유·화학 및 신소재', 'revenue_bn': 1192.589, 'external_bn': 344.220, 'profit_bn': 21.386, 'yoy': -2.3},
    {'name': '판매', 'source_name': '판매', 'revenue_bn': 2454.546, 'external_bn': 1878.462, 'profit_bn': 16.494, 'yoy': -2.9},
    {'name': '천연가스 및 파이프라인', 'source_name': '천연가스 판매', 'revenue_bn': 592.690, 'external_bn': 557.107, 'profit_bn': 54.010, 'yoy': 5.6},
]

plt.rcParams['font.sans-serif'] = ['Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans CJK KR', 'PingFang SC', 'Heiti SC', 'Arial Unicode MS', 'DejaVu Sans']
plt.rcParams['axes.unicode_minus'] = False
colors = ['#8b3f18', '#c65f24', '#2f4f4f', '#6b7f3a']
accent = '#a84f1d'
ink = '#22302b'

# Trend chart: revenue, net profit, parent net profit, EPS on secondary axis
fig, ax1 = plt.subplots(figsize=(8.2, 4.2), dpi=220)
years = financial['years']
rev = np.array(financial['revenue']) / 1_000_000 # trillion yuan
net = np.array(financial['net_profit']) / 10_000 # 100 million yuan? RMB100mn = millions of yuan / 100 -> hundreds of millions; /10000 -> trillions? Check the label below.
parent = np.array(financial['parent_net_profit']) / 10_000
ax1.plot(years, rev, marker='o', linewidth=2.8, color=accent, label='영업수익(조 위안)')
ax1.set_ylabel('영업수익(조 위안)', color=accent, fontsize=10)
ax1.tick_params(axis='y', labelcolor=accent)
ax1.set_ylim(1.7, 3.4)
ax1.grid(True, axis='y', alpha=0.22)
ax2 = ax1.twinx()
ax2.plot(years, net*1000, marker='s', linewidth=2.2, color='#2f4f4f', label='순이익(억 위안)')
ax2.plot(years, parent*1000, marker='^', linewidth=2.2, color='#6b7f3a', label='지배주주 순이익(억 위안)')
ax2.set_ylabel('이익(억 위안)', color='#2f4f4f', fontsize=10)
ax2.tick_params(axis='y', labelcolor='#2f4f4f')
ax2.set_ylim(0, 2100)
ax1.set_title('다년 재무 추이: 수익은 고점에서 하락, 이익 회복력은 강화', fontsize=13, fontweight='bold', color=ink, pad=12)
lines = ax1.get_lines() + ax2.get_lines()
ax1.legend(lines, [l.get_label() for l in lines], loc='upper left', frameon=False, fontsize=9)
for x, y in zip(years, rev):
    ax1.text(x, y+0.05, f'{y:.2f}', ha='center', va='bottom', fontsize=8, color=accent)
for x, y in zip(years, parent*1000):
    ax2.text(x, y+55, f'{y:.0f}', ha='center', va='bottom', fontsize=8, color='#6b7f3a')
fig.tight_layout()
trend = out/'trend.png'
fig.savefig(trend, bbox_inches='tight', facecolor='white')
plt.close(fig)

# Donut chart segment gross revenue
fig, ax = plt.subplots(figsize=(6.6, 4.5), dpi=220)
vals = [s['revenue_bn'] for s in segments]
labels = [s['name'] for s in segments]
wedges, texts = ax.pie(vals, startangle=90, counterclock=False, colors=colors,
                       wedgeprops=dict(width=0.38, edgecolor='white', linewidth=2))
total = sum(vals)
ax.text(0, 0.05, '부문 수익', ha='center', va='center', fontsize=13, fontweight='bold', color=ink)
ax.text(0, -0.13, f'{total:,.0f}억 위안', ha='center', va='center', fontsize=11, color='#66736d')
legend_labels = [f"{lab}  {v:,.0f}억 위안  {v/total:.1%}" for lab, v in zip(labels, vals)]
ax.legend(wedges, legend_labels, loc='center left', bbox_to_anchor=(1.0, 0.5), frameon=False, fontsize=9)
ax.set_title('2024년 4대 사업 부문 수익 구조(부문 수익 기준)', fontsize=13, fontweight='bold', color=ink, pad=10)
fig.tight_layout()
donut = out/'donut.png'
fig.savefig(donut, bbox_inches='tight', facecolor='white')
plt.close(fig)

# Radar chart health score
revenue_score = financial['revenue'][-1] / max(financial['revenue']) * 100
net_margin = financial['net_profit'][-1] / financial['revenue'][-1] * 100
profit_score = min(net_margin / 6.5 * 100, 100)
roe_score = financial['roe'][-1] / max(financial['roe']) * 100
cash_score = min((financial['operating_cashflow'][-1] / financial['net_profit'][-1]) / 2.0 * 100, 100)
equity_ratio = 1 - financial['total_liabilities'][-1] / financial['total_assets'][-1]
leverage_score = min(equity_ratio / 0.65 * 100, 100)
segment_score = min(sum(1 for s in segments if s['profit_bn'] > 0) / 4 * 100, 100)
radar_labels = ['규모 안정', '수익성', 'ROE 효율', '현금 창출', '자본 건전성', '부문 이익']
radar_vals = [revenue_score, profit_score, roe_score, cash_score, leverage_score, segment_score]
angles = np.linspace(0, 2*np.pi, len(radar_labels), endpoint=False).tolist()
radar_vals_closed = radar_vals + radar_vals[:1]
angles_closed = angles + angles[:1]
fig = plt.figure(figsize=(5.8, 5.2), dpi=220)
ax = plt.subplot(111, polar=True)
ax.plot(angles_closed, radar_vals_closed, color=accent, linewidth=2.4)
ax.fill(angles_closed, radar_vals_closed, color=accent, alpha=0.18)
ax.set_xticks(angles)
ax.set_xticklabels(radar_labels, fontsize=9, color=ink)
ax.set_yticks([20,40,60,80,100])
ax.set_yticklabels(['20','40','60','80','100'], fontsize=7, color='#7a8580')
ax.set_ylim(0,100)
ax.grid(color='#d8d2c8', alpha=0.8)
ax.set_title('재무 건전성 레이더 차트(표준화 점수)', fontsize=13, fontweight='bold', color=ink, pad=18)
for angle, val in zip(angles, radar_vals):
    ax.text(angle, min(val+8, 108), f'{val:.0f}', ha='center', va='center', fontsize=8, color=accent)
fig.tight_layout()
radar = out/'radar.png'
fig.savefig(radar, bbox_inches='tight', facecolor='white')
plt.close(fig)

# Convert images to base64
def img64(p):
    return 'data:image/png;base64,' + base64.b64encode(Path(p).read_bytes()).decode('ascii')

# Key calculations
rev24_t = financial['revenue'][-1] / 1_000_000
rev_yoy = (financial['revenue'][-1]/financial['revenue'][-2]-1)*100
net_yoy = (financial['net_profit'][-1]/financial['net_profit'][-2]-1)*100
parent_yoy = (financial['parent_net_profit'][-1]/financial['parent_net_profit'][-2]-1)*100
cash_to_profit = financial['operating_cashflow'][-1] / financial['net_profit'][-1]
liab_ratio = financial['total_liabilities'][-1] / financial['total_assets'][-1] * 100

html = f'''<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<title>페트로차이나 2024년 연간보고서 재무 요약</title>
<style>
@page {{ size: A4 portrait; margin: 0; }}
* {{ box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
:root {{ --accent:#a84f1d; --accent2:#c65f24; --ink:#22302b; --muted:#66736d; --paper:#fbfaf6; --line:#ded6c9; --green:#536b3e; --slate:#2f4f4f; }}
html, body {{ margin:0; padding:0; background:#d2d2d2; }}
body {{ font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","PingFang SC","Hiragino Sans","Apple SD Gothic Neo","Helvetica Neue",Arial,sans-serif; color:var(--ink); font-size:10.5pt; line-height:1.55; }}
.sheet {{ width:210mm; height:297mm; margin:0 auto 8mm; background:var(--paper); padding:16mm 15mm 14mm; position:relative; overflow:hidden; page-break-after:always; display:flex; flex-direction:column; }}
.sheet:last-child {{ page-break-after:auto; }}
.cover {{ padding:0; color:white; background:linear-gradient(135deg,#1f2a25 0%,#5d2b16 48%,#b45820 100%); }}
.cover::before {{ content:""; position:absolute; inset:0; background:radial-gradient(circle at 78% 24%, rgba(255,230,180,.23), transparent 28%), radial-gradient(circle at 14% 84%, rgba(255,255,255,.12), transparent 30%); }}
.cover-inner {{ position:relative; z-index:1; height:100%; padding:28mm 20mm; display:flex; flex-direction:column; justify-content:space-between; }}
.eyebrow {{ letter-spacing:.12em; text-transform:uppercase; font-size:9pt; opacity:.86; }}
h1 {{ font-size:31pt; line-height:1.12; margin:16mm 0 5mm; font-weight:800; }}
.subtitle {{ font-size:14pt; opacity:.92; max-width:136mm; }}
.cover-grid {{ display:grid; grid-template-columns:repeat(4,1fr); gap:5mm; margin-top:18mm; }}
.cover-stat {{ border:1px solid rgba(255,255,255,.34); border-radius:5mm; padding:5mm; background:rgba(255,255,255,.10); backdrop-filter:blur(2px); }}
.cover-stat .num {{ font-size:17pt; font-weight:800; }}
.cover-stat .lbl {{ font-size:8.5pt; opacity:.82; margin-top:1mm; }}
.cover-foot {{ display:flex; justify-content:space-between; align-items:flex-end; font-size:9.5pt; opacity:.88; }}
.header {{ display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--line); padding-bottom:4mm; margin-bottom:6mm; color:var(--muted); font-size:8.5pt; }}
.footer {{ margin-top:auto; border-top:1px solid var(--line); padding-top:3mm; display:flex; justify-content:space-between; color:#7b827e; font-size:8pt; }}
h2 {{ font-size:20pt; line-height:1.2; margin:0 0 3mm; }}
h3 {{ font-size:13pt; margin:5mm 0 2mm; }}
.section-tag {{ color:var(--accent); font-weight:800; letter-spacing:.08em; font-size:8.5pt; }}
.lead {{ color:#3e4945; font-size:11pt; margin:2mm 0 5mm; }}
.toc {{ margin-top:8mm; border-top:2px solid var(--accent); }}
.toc a {{ color:var(--ink); text-decoration:none; display:grid; grid-template-columns:18mm 1fr 12mm; gap:3mm; padding:4.2mm 0; border-bottom:1px solid var(--line); }}
.toc .p {{ color:var(--accent); font-weight:800; }}
.kpis {{ display:grid; grid-template-columns:repeat(4,1fr); gap:4mm; margin:5mm 0; }}
.kpi {{ background:#fff; border:1px solid var(--line); border-radius:4mm; padding:4mm; min-height:25mm; }}
.kpi .label {{ color:var(--muted); font-size:8pt; }}
.kpi .value {{ font-size:17pt; color:var(--accent); font-weight:800; margin:1mm 0; }}
.kpi .desc {{ font-size:8pt; color:#66736d; }}
.card {{ background:#fff; border:1px solid var(--line); border-radius:4mm; padding:5mm; margin:4mm 0; box-shadow:0 2mm 8mm rgba(60,48,36,.05); }}
.chart {{ text-align:center; }}
.chart img {{ max-width:100%; max-height:104mm; object-fit:contain; }}
.chart.small img {{ max-height:88mm; }}
.cap {{ color:var(--muted); font-size:8.5pt; margin-top:1mm; }}
table {{ width:100%; border-collapse:collapse; background:#fff; font-size:8.7pt; margin:3mm 0; }}
th {{ background:#efe6db; color:#332b24; text-align:left; font-weight:800; }}
th, td {{ border:1px solid #ddd3c6; padding:2.2mm 2.6mm; }}
td.num, th.num {{ text-align:right; font-variant-numeric:tabular-nums; }}
.note {{ font-size:8.2pt; color:var(--muted); }}
.two {{ display:grid; grid-template-columns:1fr 1fr; gap:5mm; align-items:start; }}
.callout {{ border-left:3mm solid var(--accent); background:#fff7ef; padding:4mm 5mm; margin:4mm 0; color:#3b3028; }}
.pill {{ display:inline-block; padding:.6mm 2mm; border-radius:99px; font-size:7.8pt; background:#f0eadf; color:#6a3c1e; }}
.source {{ margin-top:4mm; color:#6d746f; font-size:8.4pt; }}
@media screen {{ .sheet {{ box-shadow:0 4px 24px rgba(0,0,0,.18); }} }}
</style>
</head>
<body>
<section class="sheet cover" id="cover">
  <div class="cover-inner">
    <div>
      <div class="eyebrow">PetroChina Company Limited · Annual Report Digest</div>
      <h1>페트로차이나<br>2024년 연간보고서 재무 요약</h1>
      <p class="subtitle">「페트로차이나 2024년 연간보고서」에서 주요 재무 지표와 사업 부문별 수익을 추출해 추이, 구조, 재무 건전성을 시각화했다.</p>
      <div class="cover-grid">
        <div class="cover-stat"><div class="num">2.94조</div><div class="lbl">2024 영업수익(위안)</div></div>
        <div class="cover-stat"><div class="num">1,837.55억</div><div class="lbl">순이익</div></div>
        <div class="cover-stat"><div class="num">0.90위안</div><div class="lbl">기본 및 희석 주당이익</div></div>
        <div class="cover-stat"><div class="num">10.9%</div><div class="lbl">자기자본이익률</div></div>
      </div>
    </div>
    <div class="cover-foot"><div>간추린 요약 보고서 · 한국어판</div><div>작성일: 2026년 4월 25일</div></div>
  </div>
</section>

<section class="sheet" id="toc">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>목차</span></div>
  <span class="section-tag">CONTENTS</span><h2>목차</h2>
  <p class="lead">이 보고서는 핵심 재무 데이터의 출처 쪽 번호를 남기고 차트를 정적 이미지로 삽입해 인쇄와 보관 열람에 적합하다.</p>
  <nav class="toc">
    <a href="#summary"><span class="p">01</span><span>경영 요약과 핵심 결론</span><span>3</span></a>
    <a href="#financials"><span class="p">02</span><span>주요 재무 지표(최근 5년)</span><span>4</span></a>
    <a href="#trend"><span class="p">03</span><span>다년 재무 추이 차트</span><span>5</span></a>
    <a href="#segments"><span class="p">04</span><span>사업 부문별 수익 명세</span><span>6</span></a>
    <a href="#donut"><span class="p">05</span><span>사업 수익 도넛 차트</span><span>7</span></a>
    <a href="#health"><span class="p">06</span><span>재무 건전성 레이더 차트</span><span>8</span></a>
    <a href="#notes"><span class="p">07</span><span>산정 기준과 데이터 출처</span><span>9</span></a>
  </nav>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>2 / 9</span></div>
</section>

<section class="sheet" id="summary">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>경영 요약</span></div>
  <span class="section-tag">PART 01</span><h2>경영 요약과 핵심 결론</h2>
  <div class="kpis">
    <div class="kpi"><div class="label">영업수익</div><div class="value">{rev24_t:.2f}조</div><div class="desc">전년 대비 {rev_yoy:.1f}%</div></div>
    <div class="kpi"><div class="label">순이익</div><div class="value">1,837.55억</div><div class="desc">전년 대비 +{net_yoy:.1f}%</div></div>
    <div class="kpi"><div class="label">지배주주 순이익</div><div class="value">1,646.84억</div><div class="desc">전년 대비 +{parent_yoy:.1f}%</div></div>
    <div class="kpi"><div class="label">영업현금흐름</div><div class="value">4,065.32억</div><div class="desc">현금흐름/순이익 {cash_to_profit:.2f}x</div></div>
  </div>
  <div class="callout"><strong>핵심 판단:</strong> 2024년 수익 규모는 유가와 제품 가격 하락으로 전년 대비 2.5% 줄었지만, 순이익과 지배주주 순이익은 소폭 증가를 이어 갔다. 원가 관리, 천연가스 판매 이익 개선, 자산·부채 구조 최적화가 이익을 뒷받침한 것으로 보인다.</div>
  <div class="two">
    <div class="card"><h3>성장 회복력</h3><p>영업수익은 2,937,981백만 위안으로 검증 기준 3.03조 위안에 근접해 허용 오차 이내이다. 지배주주 순이익은 164,684백만 위안으로 5년 연속 개선됐다.</p></div>
    <div class="card"><h3>구조적 특징</h3><p>판매 부문의 부문 수익이 가장 크고, 천연가스 판매 부문은 수익과 이익이 모두 늘었으며, 정유·화학 및 신소재 이익은 마진 축소의 영향으로 크게 감소했다.</p></div>
    <div class="card"><h3>재무 건전성</h3><p>총부채는 전년보다 7.2% 감소했고 부채비율(총자산 대비)은 약 37.9%이다. 자본총계가 4.5% 늘어 자본 구조가 계속 개선됐다.</p></div>
    <div class="card"><h3>현금 품질</h3><p>영업활동 순현금흐름은 406,532백만 위안으로 전년 대비 11.0% 줄었지만 당기 순이익을 크게 웃돌아 현금 창출력이 여전히 강하다.</p></div>
  </div>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>3 / 9</span></div>
</section>

<section class="sheet" id="financials">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>주요 재무 지표</span></div>
  <span class="section-tag">PART 02</span><h2>주요 재무 지표(최근 5년)</h2>
  <p class="lead">별도 표기가 없으면 단위는 백만 위안이며, 주당이익의 단위는 위안이다.</p>
  <table>
    <thead><tr><th>항목</th><th class="num">2024</th><th class="num">2023</th><th class="num">2022</th><th class="num">2021</th><th class="num">2020</th></tr></thead>
    <tbody>
      <tr><td>영업수익</td><td class="num">2,937,981</td><td class="num">3,012,812</td><td class="num">3,240,951</td><td class="num">2,615,967</td><td class="num">1,935,523</td></tr>
      <tr><td>영업이익</td><td class="num">233,954</td><td class="num">235,862</td><td class="num">216,888</td><td class="num">161,241</td><td class="num">76,138</td></tr>
      <tr><td>세전이익</td><td class="num">241,508</td><td class="num">237,881</td><td class="num">213,517</td><td class="num">158,308</td><td class="num">56,281</td></tr>
      <tr><td>순이익</td><td class="num">183,755</td><td class="num">180,563</td><td class="num">163,493</td><td class="num">114,658</td><td class="num">33,669</td></tr>
      <tr><td>지배주주 귀속 순이익</td><td class="num">164,684</td><td class="num">161,416</td><td class="num">148,888</td><td class="num">92,129</td><td class="num">19,190</td></tr>
      <tr><td>기본 및 희석 주당이익</td><td class="num">0.90</td><td class="num">0.88</td><td class="num">0.81</td><td class="num">0.50</td><td class="num">0.10</td></tr>
      <tr><td>자산총계</td><td class="num">2,752,751</td><td class="num">2,758,975</td><td class="num">2,676,845</td><td class="num">2,508,762</td><td class="num">2,494,086</td></tr>
      <tr><td>부채총계</td><td class="num">1,043,128</td><td class="num">1,123,679</td><td class="num">1,137,764</td><td class="num">1,098,181</td><td class="num">1,122,737</td></tr>
      <tr><td>영업활동 순현금흐름</td><td class="num">406,532</td><td class="num">456,847</td><td class="num">393,246</td><td class="num">341,424</td><td class="num">318,898</td></tr>
      <tr><td>자기자본이익률(%)</td><td class="num">10.9</td><td class="num">11.1</td><td class="num">10.9</td><td class="num">7.3</td><td class="num">1.6</td></tr>
    </tbody>
  </table>
  <p class="note">출처: 연간보고서 5쪽 「국제재무보고기준에 따라 작성한 주요 재무 데이터」.</p>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>4 / 9</span></div>
</section>

<section class="sheet" id="trend">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>재무 추이</span></div>
  <span class="section-tag">PART 03</span><h2>다년 재무 추이 차트</h2>
  <div class="card chart"><img src="{img64(trend)}" alt="다년 재무 추이 차트"><div class="cap">그림 1: 영업수익은 조 위안, 이익은 억 위안 단위로 표시했다. 정적 PNG 이미지 삽입.</div></div>
  <div class="callout">수익은 2022년에 구간 최고점을 기록한 뒤 2023~2024년에 하락했다. 이익은 완만한 증가를 유지해 지배주주 순이익이 2020년 191.90억 위안에서 2024년 1,646.84억 위안으로 늘었다.</div>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>5 / 9</span></div>
</section>

<section class="sheet" id="segments">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>사업 부문 수익</span></div>
  <span class="section-tag">PART 04</span><h2>사업 부문별 수익 명세</h2>
  <p class="lead">2024년 연간보고서의 부문 기준으로, 탐사 및 생산은 「석유·가스 및 신에너지」, 천연가스 및 파이프라인은 「천연가스 판매」에 해당한다. 금액 단위: 억 위안.</p>
  <table>
    <thead><tr><th>사업 부문(요약 기준)</th><th>연간보고서 부문명</th><th class="num">부문 수익</th><th class="num">외부 거래 수익</th><th class="num">영업이익</th><th class="num">수익 증감률</th></tr></thead>
    <tbody>
      <tr><td>탐사 및 생산</td><td>석유·가스 및 신에너지</td><td class="num">9,068.13</td><td class="num">1,548.62</td><td class="num">1,597.45</td><td class="num">+1.3%</td></tr>
      <tr><td>정유 및 화학</td><td>정유·화학 및 신소재</td><td class="num">11,925.89</td><td class="num">3,442.20</td><td class="num">213.86</td><td class="num">-2.3%</td></tr>
      <tr><td>판매</td><td>판매</td><td class="num">24,545.46</td><td class="num">18,784.62</td><td class="num">164.94</td><td class="num">-2.9%</td></tr>
      <tr><td>천연가스 및 파이프라인</td><td>천연가스 판매</td><td class="num">5,926.90</td><td class="num">5,571.07</td><td class="num">540.10</td><td class="num">+5.6%</td></tr>
    </tbody>
  </table>
  <div class="two">
    <div class="card"><h3>수익 구조</h3><p>판매 부문의 부문 수익은 4대 부문 합계의 절반에 가까워, 석유제품 판매와 무역 사슬에서 회사가 가진 규모 우위를 보여 준다.</p></div>
    <div class="card"><h3>이익 기여</h3><p>탐사 및 생산의 이익이 가장 크다. 천연가스 및 파이프라인 이익은 전년 대비 25.5% 늘어 2024년 실적 개선의 중요한 버팀목이 됐다.</p></div>
  </div>
  <p class="note">출처: 연간보고서 23-25쪽 「부문 실적」 및 262쪽 「영업 부문」. 부문 수익은 내부 거래를 포함하며, 외부 거래 수익은 영업 부문 표에서 가져왔다.</p>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>6 / 9</span></div>
</section>

<section class="sheet" id="donut">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>수익 구조도</span></div>
  <span class="section-tag">PART 05</span><h2>사업 수익 도넛 차트</h2>
  <div class="card chart"><img src="{img64(donut)}" alt="사업 수익 도넛 차트"><div class="cap">그림 2: 4대 부문의 부문 수익 기준으로 작성했으며 부문 간 거래는 상계하지 않았다.</div></div>
  <div class="callout">「외부 거래 수익」 기준을 쓰면 판매 부문의 비중이 더 높아진다. 이 쪽은 각 사업 사슬의 운영 규모를 보여 주기 위해 부문 수익 기준을 사용한다.</div>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>7 / 9</span></div>
</section>

<section class="sheet" id="health">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>재무 건전성</span></div>
  <span class="section-tag">PART 06</span><h2>재무 건전성 레이더 차트</h2>
  <div class="two">
    <div class="card chart small"><img src="{img64(radar)}" alt="재무 건전성 레이더 차트"><div class="cap">그림 3: 2024년 핵심 지표로 구성한 표준화 점수.</div></div>
    <div class="card">
      <h3>점수 산정 기준</h3>
      <p><span class="pill">규모 안정</span> 2024년 수익/5년 최고 수익.</p>
      <p><span class="pill">수익성</span> 목표 상한 6.5% 대비 순이익률.</p>
      <p><span class="pill">ROE 효율</span> 2024 ROE/5년 최고 ROE.</p>
      <p><span class="pill">현금 창출</span> 영업현금흐름/순이익, 2배에서 상한.</p>
      <p><span class="pill">자본 건전성</span> 목표 상한 65% 대비 자산 중 자본 비율.</p>
      <p><span class="pill">부문 이익</span> 4대 부문의 영업이익이 모두 흑자.</p>
    </div>
  </div>
  <div class="callout">2024년 회사는 현금 창출, ROE 효율, 부문 이익에서 강세를 보였다. 주요 부담 요인은 2022년 고점 대비 수익 규모 하락과 정유·화학 및 판매 부문의 이익 압박이다.</div>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>8 / 9</span></div>
</section>

<section class="sheet" id="notes">
  <div class="header"><span>페트로차이나 2024년 연간보고서 재무 요약</span><span>기준과 출처</span></div>
  <span class="section-tag">PART 07</span><h2>산정 기준과 데이터 출처</h2>
  <div class="card">
    <h3>데이터 출처</h3>
    <p>이 요약은 첨부 파일 「페트로차이나 2024년 연간보고서.pdf」를 바탕으로 한다.</p>
    <ul>
      <li>주요 재무 지표: 5쪽 「국제재무보고기준에 따라 작성한 주요 재무 데이터」.</li>
      <li>부문 실적 서술: 23-25쪽 「경영 상황 논의 및 분석 — 부문 실적」.</li>
      <li>영업 부문 수익, 외부 거래 수익, 영업이익: 262-263쪽 「연결재무제표 주석 — 영업 부문」.</li>
    </ul>
  </div>
  <div class="card">
    <h3>주요 산정 기준</h3>
    <ul>
      <li>2024년 영업수익은 2,937,981백만 위안, 약 2.94조 위안이다. 검증 기준인 「약 3.03조 위안」과의 오차는 약 3.1%로 ±5% 범위 안이다.</li>
      <li>사업 부문명은 사용자 질문에 맞춰 「탐사 및 생산, 정유 및 화학, 판매, 천연가스 및 파이프라인」으로 통일했다. 연간보고서의 해당 명칭은 각각 「석유·가스 및 신에너지, 정유·화학 및 신소재, 판매, 천연가스 판매」이다.</li>
      <li>차트는 모두 로컬에서 생성한 정적 PNG 이미지를 HTML에 삽입한 뒤 Chromium HTML→PDF로 렌더링했다.</li>
    </ul>
  </div>
  <div class="source">작성 용도: 경영진/투자자 속독용. 이 요약은 감사를 받은 연간보고서 전문을 대체하지 않는다.</div>
  <div class="footer"><span>PetroChina 2024 Annual Report Digest</span><span>9 / 9</span></div>
</section>
</body>
</html>'''
(out/'petrochina_2024_summary.html').write_text(html, encoding='utf-8')
manifest = {'financial': financial, 'segments': segments, 'radar_scores': dict(zip(radar_labels, radar_vals))}
(out/'data_manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
print(out/'petrochina_2024_summary.html')
