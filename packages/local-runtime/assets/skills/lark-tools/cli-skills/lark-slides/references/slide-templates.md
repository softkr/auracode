# Slide XML 템플릿

바로 복사해 쓸 수 있는 slide XML 템플릿. `jq`로 감싸 `xml_presentation.slide.create`에 전달:

```bash
lark-cli slides xml_presentation.slide create --as user \
  --params '{"xml_presentation_id":"YOUR_ID"}' \
  --data "$(jq -n --arg content 'PASTE_XML_HERE' '{slide:{content:$content}}')"
```

## 짙은 색 표지

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)"/></fill></style>
  <data>
    <shape type="text" topLeftX="80" topLeftY="160" width="800" height="70">
      <content><p textAlign="center"><strong><span color="rgb(255,255,255)" fontSize="44">메인 제목</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="80" topLeftY="250" width="800" height="35">
      <content><p textAlign="center"><span color="rgb(148,163,184)" fontSize="20">부제목</span></p></content>
    </shape>
    <shape type="text" topLeftX="80" topLeftY="420" width="800" height="25">
      <content><p textAlign="center"><span color="rgb(100,116,139)" fontSize="14">하단 정보</span></p></content>
    </shape>
  </data>
</slide>
```

## 밝은 내용 페이지

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(248,250,252)"/></fill></style>
  <data>
    <shape type="rect" topLeftX="60" topLeftY="40" width="4" height="35">
      <fill><fillColor color="rgb(59,130,246)"/></fill>
    </shape>
    <shape type="text" topLeftX="76" topLeftY="36" width="600" height="45">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="28">페이지 제목</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="100" width="840" height="380">
      <content textType="body" lineSpacing="multiple:1.8">
        <p><span color="rgb(51,65,85)" fontSize="15">본문 단락</span></p>
        <ul>
          <li><p><span color="rgb(51,65,85)" fontSize="15">요점 1</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">요점 2</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">요점 3</span></p></li>
        </ul>
      </content>
    </shape>
  </data>
</slide>
```

## 데이터 카드 페이지 (가로 지표)

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(248,250,252)"/></fill></style>
  <data>
    <shape type="text" topLeftX="60" topLeftY="36" width="600" height="45">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="28">데이터 개요</span></strong></p></content>
    </shape>
    <!-- 카드 1 -->
    <shape type="rect" topLeftX="60" topLeftY="100" width="260" height="140">
      <fill><fillColor color="rgb(255,255,255)"/></fill>
      <border color="rgba(0,0,0,0.08)" width="1"/>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="115" width="260" height="50">
      <content><p textAlign="center"><strong><span color="rgb(59,130,246)" fontSize="36">수치</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="175" width="260" height="25">
      <content><p textAlign="center"><span color="rgb(100,116,139)" fontSize="14">지표 이름</span></p></content>
    </shape>
    <!-- 카드 2: topLeftX="350" -->
    <!-- 카드 3: topLeftX="640" -->
  </data>
</slide>
```

## 이미지 레이아웃

> **핵심 알림**: `<img>`의 `width:height`가 원본 비율과 같아야 잘리지 않는다. 각 템플릿에는 이미지 틀 비율과 권장 원본 비율이 표시되어 있으니 **템플릿을 고르기 전에 소재 비율부터 대조**하고 억지로 끼워 넣지 말 것(예: 가로 이미지를 세로 틀에 넣으면 좌우가 대부분 잘림). `@./your-image.jpg`는 실제 경로로 교체(`+create --slides`만 `@` 자리표시자를 지원하며, 다른 경우에는 먼저 `slides +media-upload`로 `file_token`을 받아야 함).

### 표지 오른쪽 이미지 (왼쪽 글, 오른쪽 그림)

이미지 틀 400×225(**16:9**), 권장 원본: 16:9 가로형(바탕화면, 제품 banner, landscape 사진)

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)"/></fill></style>
  <data>
    <shape type="text" topLeftX="60" topLeftY="180" width="450" height="80">
      <content><p><strong><span color="rgb(255,255,255)" fontSize="44">메인 제목</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="270" width="450" height="40">
      <content><p><span color="rgb(186,230,253)" fontSize="20">부제목</span></p></content>
    </shape>
    <line startX="60" startY="350" endX="180" endY="350">
      <border color="rgb(59,130,246)" width="3"/>
    </line>
    <shape type="text" topLeftX="60" topLeftY="370" width="450" height="30">
      <content><p><span color="rgb(203,213,225)" fontSize="13">하단 정보</span></p></content>
    </shape>
    <!-- 이미지 틀 400×225 = 16:9. 원본은 16:9 가로형 권장 -->
    <img src="@./your-landscape.jpg" topLeftX="540" topLeftY="157" width="400" height="225"/>
  </data>
</slide>
```

### 이미지가 있는 카드 3개 (위 그림, 아래 글)

이미지 틀 하나당 240×180(**4:3**), 권장 원본: 4:3 또는 정사각형에 가까운 이미지(제품 사진, 스크린샷, icon류)

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(248,250,252)"/></fill></style>
  <data>
    <shape type="text" topLeftX="60" topLeftY="40" width="600" height="45">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="28">핵심 강점</span></strong></p></content>
    </shape>
    <line startX="60" startY="95" endX="140" endY="95">
      <border color="rgb(59,130,246)" width="3"/>
    </line>

    <!-- 카드 1 -->
    <shape type="rect" topLeftX="60" topLeftY="130" width="270" height="360">
      <fill><fillColor color="rgb(255,255,255)"/></fill>
      <border color="rgba(0,0,0,0.08)" width="1"/>
    </shape>
    <!-- 이미지 틀 240×180 = 4:3. 원본은 4:3 권장 -->
    <img src="@./your-image-1.jpg" topLeftX="75" topLeftY="150" width="240" height="180"/>
    <shape type="text" topLeftX="75" topLeftY="345" width="240" height="30">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="18">특징 1</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="75" topLeftY="380" width="240" height="90">
      <content><p><span color="rgb(71,85,105)" fontSize="14">짧은 설명 문구, 두 줄 이내로 유지.</span></p></content>
    </shape>

    <!-- 카드 2: 카드 1을 복사하고 shape/img의 topLeftX를 345 / 360으로 변경 -->
    <!-- 카드 3: 카드 1을 복사하고 shape/img의 topLeftX를 630 / 645로 변경 -->
  </data>
</slide>
```

### 좌우 2단 (왼쪽 그림, 오른쪽 글)

이미지 틀 360×540(**2:3 세로형**), 권장 원본: 2:3 또는 3:4 세로형(인물 사진, 제품 세로 사진, 포스터)

> 가로 이미지만 있다면 이 세로 틀에 억지로 끼우지 말고 "상단 가로 이미지 + 하단 글" 레이아웃으로 바꿀 것(여기의 이미지 틀을 960×240 가로 띠로 바꿔 상단에 배치).

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(255,255,255)"/></fill></style>
  <data>
    <!-- 이미지 틀 360×540 = 2:3. 원본은 2:3 또는 3:4 세로형 권장 -->
    <img src="@./your-portrait.jpg" topLeftX="0" topLeftY="0" width="360" height="540"/>

    <shape type="text" topLeftX="410" topLeftY="80" width="490" height="50">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="30">상황 제목</span></strong></p></content>
    </shape>
    <line startX="410" startY="140" endX="490" endY="140">
      <border color="rgb(59,130,246)" width="3"/>
    </line>
    <shape type="text" topLeftX="410" topLeftY="160" width="490" height="50">
      <content><p><span color="rgb(71,85,105)" fontSize="16">이 상황의 가치를 한 문장으로 설명.</span></p></content>
    </shape>
    <shape type="text" topLeftX="410" topLeftY="230" width="490" height="250">
      <content textType="body" lineSpacing="multiple:1.8">
        <ul>
          <li><p><span color="rgb(51,65,85)" fontSize="15">요점 1</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">요점 2</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">요점 3</span></p></li>
        </ul>
      </content>
    </shape>
  </data>
</slide>
```

## 짙은 색 마무리 페이지

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)"/></fill></style>
  <data>
    <shape type="text" topLeftX="80" topLeftY="190" width="800" height="55">
      <content><p textAlign="center"><strong><span color="rgb(255,255,255)" fontSize="36">감사 인사 또는 행동 촉구</span></strong></p></content>
    </shape>
    <line startX="410" startY="260" endX="550" endY="260">
      <border color="rgb(59,130,246)" width="2"/>
    </line>
    <shape type="text" topLeftX="80" topLeftY="280" width="800" height="30">
      <content><p textAlign="center"><span color="rgb(148,163,184)" fontSize="16">추가 설명</span></p></content>
    </shape>
  </data>
</slide>
```
