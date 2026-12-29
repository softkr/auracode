# Slide XML templates

Slide XML templates you can copy and use as is. Wrap with `jq` and pass to `xml_presentation.slide.create`:

```bash
lark-cli slides xml_presentation.slide create --as user \
  --params '{"xml_presentation_id":"YOUR_ID"}' \
  --data "$(jq -n --arg content 'PASTE_XML_HERE' '{slide:{content:$content}}')"
```

## Dark cover page

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)"/></fill></style>
  <data>
    <shape type="text" topLeftX="80" topLeftY="160" width="800" height="70">
      <content><p textAlign="center"><strong><span color="rgb(255,255,255)" fontSize="44">Main title</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="80" topLeftY="250" width="800" height="35">
      <content><p textAlign="center"><span color="rgb(148,163,184)" fontSize="20">Subtitle</span></p></content>
    </shape>
    <shape type="text" topLeftX="80" topLeftY="420" width="800" height="25">
      <content><p textAlign="center"><span color="rgb(100,116,139)" fontSize="14">Footer information</span></p></content>
    </shape>
  </data>
</slide>
```

## Light content page

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(248,250,252)"/></fill></style>
  <data>
    <shape type="rect" topLeftX="60" topLeftY="40" width="4" height="35">
      <fill><fillColor color="rgb(59,130,246)"/></fill>
    </shape>
    <shape type="text" topLeftX="76" topLeftY="36" width="600" height="45">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="28">Page title</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="100" width="840" height="380">
      <content textType="body" lineSpacing="multiple:1.8">
        <p><span color="rgb(51,65,85)" fontSize="15">Body paragraph</span></p>
        <ul>
          <li><p><span color="rgb(51,65,85)" fontSize="15">Point 1</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">Point 2</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">Point 3</span></p></li>
        </ul>
      </content>
    </shape>
  </data>
</slide>
```

## Data card page (horizontal metrics)

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(248,250,252)"/></fill></style>
  <data>
    <shape type="text" topLeftX="60" topLeftY="36" width="600" height="45">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="28">Data overview</span></strong></p></content>
    </shape>
    <!-- Card 1 -->
    <shape type="rect" topLeftX="60" topLeftY="100" width="260" height="140">
      <fill><fillColor color="rgb(255,255,255)"/></fill>
      <border color="rgba(0,0,0,0.08)" width="1"/>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="115" width="260" height="50">
      <content><p textAlign="center"><strong><span color="rgb(59,130,246)" fontSize="36">Value</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="175" width="260" height="25">
      <content><p textAlign="center"><span color="rgb(100,116,139)" fontSize="14">Metric name</span></p></content>
    </shape>
    <!-- Card 2: topLeftX="350" -->
    <!-- Card 3: topLeftX="640" -->
  </data>
</slide>
```

## Image layouts

> **Key reminder**: an `<img>` is not cropped only when its `width:height` equals the original image's aspect ratio. Each template states the image frame ratio and the recommended source ratio, so **check your asset's ratio before choosing a template** and do not force it in (e.g. a landscape image placed in a portrait frame loses most of its left and right sides). Replace `@./your-image.jpg` with the actual path (only `+create --slides` supports the `@` placeholder; in other cases, first get a `file_token` with `slides +media-upload`).

### Cover with image on the right (text left, picture right)

Image frame 400×225 (**16:9**), recommended source: 16:9 landscape (desktop wallpaper, product banner, landscape photo)

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)"/></fill></style>
  <data>
    <shape type="text" topLeftX="60" topLeftY="180" width="450" height="80">
      <content><p><strong><span color="rgb(255,255,255)" fontSize="44">Main title</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="60" topLeftY="270" width="450" height="40">
      <content><p><span color="rgb(186,230,253)" fontSize="20">Subtitle</span></p></content>
    </shape>
    <line startX="60" startY="350" endX="180" endY="350">
      <border color="rgb(59,130,246)" width="3"/>
    </line>
    <shape type="text" topLeftX="60" topLeftY="370" width="450" height="30">
      <content><p><span color="rgb(203,213,225)" fontSize="13">Footer information</span></p></content>
    </shape>
    <!-- Image frame 400×225 = 16:9. A 16:9 landscape source is recommended -->
    <img src="@./your-landscape.jpg" topLeftX="540" topLeftY="157" width="400" height="225"/>
  </data>
</slide>
```

### Three cards with images (picture above, text below)

Each image frame 240×180 (**4:3**), recommended source: 4:3 or near-square images (product photos, screenshots, icons)

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(248,250,252)"/></fill></style>
  <data>
    <shape type="text" topLeftX="60" topLeftY="40" width="600" height="45">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="28">Key strengths</span></strong></p></content>
    </shape>
    <line startX="60" startY="95" endX="140" endY="95">
      <border color="rgb(59,130,246)" width="3"/>
    </line>

    <!-- Card 1 -->
    <shape type="rect" topLeftX="60" topLeftY="130" width="270" height="360">
      <fill><fillColor color="rgb(255,255,255)"/></fill>
      <border color="rgba(0,0,0,0.08)" width="1"/>
    </shape>
    <!-- Image frame 240×180 = 4:3. A 4:3 source is recommended -->
    <img src="@./your-image-1.jpg" topLeftX="75" topLeftY="150" width="240" height="180"/>
    <shape type="text" topLeftX="75" topLeftY="345" width="240" height="30">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="18">Feature 1</span></strong></p></content>
    </shape>
    <shape type="text" topLeftX="75" topLeftY="380" width="240" height="90">
      <content><p><span color="rgb(71,85,105)" fontSize="14">Short description, kept within two lines.</span></p></content>
    </shape>

    <!-- Card 2: copy card 1 and change the shape/img topLeftX to 345 / 360 -->
    <!-- Card 3: copy card 1 and change the shape/img topLeftX to 630 / 645 -->
  </data>
</slide>
```

### Two columns (picture left, text right)

Image frame 360×540 (**2:3 portrait**), recommended source: 2:3 or 3:4 portrait (portrait photo, vertical product shot, poster)

> If you only have a landscape image, do not force it into this portrait frame; switch to the "top landscape image + text below" layout instead (change the image frame here to a 960×240 horizontal strip and place it at the top).

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="rgb(255,255,255)"/></fill></style>
  <data>
    <!-- Image frame 360×540 = 2:3. A 2:3 or 3:4 portrait source is recommended -->
    <img src="@./your-portrait.jpg" topLeftX="0" topLeftY="0" width="360" height="540"/>

    <shape type="text" topLeftX="410" topLeftY="80" width="490" height="50">
      <content><p><strong><span color="rgb(15,23,42)" fontSize="30">Scenario title</span></strong></p></content>
    </shape>
    <line startX="410" startY="140" endX="490" endY="140">
      <border color="rgb(59,130,246)" width="3"/>
    </line>
    <shape type="text" topLeftX="410" topLeftY="160" width="490" height="50">
      <content><p><span color="rgb(71,85,105)" fontSize="16">Describe the value of this scenario in one sentence.</span></p></content>
    </shape>
    <shape type="text" topLeftX="410" topLeftY="230" width="490" height="250">
      <content textType="body" lineSpacing="multiple:1.8">
        <ul>
          <li><p><span color="rgb(51,65,85)" fontSize="15">Point 1</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">Point 2</span></p></li>
          <li><p><span color="rgb(51,65,85)" fontSize="15">Point 3</span></p></li>
        </ul>
      </content>
    </shape>
  </data>
</slide>
```

## Dark closing page

```xml
<slide xmlns="http://www.larkoffice.com/sml/2.0">
  <style><fill><fillColor color="linear-gradient(135deg,rgba(15,23,42,1) 0%,rgba(56,97,140,1) 100%)"/></fill></style>
  <data>
    <shape type="text" topLeftX="80" topLeftY="190" width="800" height="55">
      <content><p textAlign="center"><strong><span color="rgb(255,255,255)" fontSize="36">Thank-you message or call to action</span></strong></p></content>
    </shape>
    <line startX="410" startY="260" endX="550" endY="260">
      <border color="rgb(59,130,246)" width="2"/>
    </line>
    <shape type="text" topLeftX="80" topLeftY="280" width="800" height="30">
      <content><p textAlign="center"><span color="rgb(148,163,184)" fontSize="16">Additional notes</span></p></content>
    </shape>
  </data>
</slide>
```
