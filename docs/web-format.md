# 프로젝트 웹 서식

프로젝트 루트의 `_qollab-web.yml`에 칩, 발행물 주소와 사용자 정의 Typst 함수의 웹 표시를 지정한다. 파일 패널에서 YAML 파일로 생성·편집하며 저장하면 편집자의 웹 미리보기와 해당 프로젝트의 VitePress 발행물에 적용된다. 공동 편집자는 프로젝트 변경 이벤트로 새 정의를 받는다. 발행물은 저장 후 재빌드되며, 프로젝트 ZIP에도 이 파일이 포함된다.

`chips`에 등록한 이름은 본문과 제목의 `[이름]`을 텍스트 칩으로 표시한다. `defaultChip`을 지정하면 등록하지 않은 다른 `[...]`도 모두 그 색의 칩이 된다. 원문과 번호, 참조는 유지하며 코드, 링크와 이스케이프한 대괄호에는 적용하지 않는다. 색상은 6자리 HEX 값으로 지정한다. `dark`를 지정하면 다크 테마에서 해당 색상을 사용하고, 생략하면 기본 색상을 사용한다. 브라우저 인쇄는 기본 색상을 사용한다.

```yaml
version: 1
chips:
  EV:
    color: "#1E40AF"
    background: "#DBEAFE"
    dark:
      color: "#93C5FD"
      background: "#1F2739"
defaultChip:
  color: "#E11D48"
  background: "#FDECEF"
```

칩 모양은 고정이다. 글자는 12px Pretendard Medium이고, 안쪽 여백은 세로 3px·가로 8px, 모서리 반경은 6px이며 테두리는 없다. 칩의 세로 중심은 주변 글자 크기의 0.355배만큼 기준선 위, 즉 Pretendard 한글의 가운데에 둔다. 칩 글자는 Pretendard Medium의 실제 글자 윤곽으로 칩 가운데에 맞춘다. 발행물과 오프라인 웹 내보내기에 칩 글꼴을 포함한다.

인용 블록(`>`)의 마지막 문단이 칩으로 끝나면 인용 블록 전체를 그 칩의 색으로 표시한다. 바탕은 칩 바탕색을, 왼쪽 선은 칩 글자색을 옅게 사용하며 다크 테마와 인쇄에서도 칩과 같은 색 전환을 따른다. 예를 들어 `> 본문. [2028년 도입]`은 `2028년 도입` 칩 색의 패널이 된다. 칩으로 끝나지 않는 인용 블록은 기본 모양을 유지한다.

PDF 렌더링은 문서에 나오는 칩마다 색과 글자 위치를 `.qollab/chips.json`에 `{이름: {color, background, shift, rise}}`로 기록한다. `shift`는 글자 윤곽을 칩 가운데로 옮기는 가로 거리, `rise`는 글자 윤곽의 가운데에서 대문자 높이의 절반을 뺀 높이이며 단위는 모두 em이다. 칩을 그리는 show 규칙은 프로젝트의 Typst 양식에서 `json("/.qollab/chips.json")`으로 이 값을 읽어 지정한다. 기본 양식은 칩을 그리지 않는다.

`shortTitle`은 발행물 위쪽 막대에 표시할 짧은 이름이다. 문서 설정에 `year`가 있으면 뒤에 붙는다. 생략하면 사이트 제목을 표시한다.

`addresses: numbers`를 지정하면 번호 붙은 제목과 장별 페이지의 주소를 번호로 만든다. 예를 들어 `T 3.2.1`은 `t-3-2-1`이 된다. 번호에 영문·숫자가 아닌 말이 있으면 `slugs`에 주소용 이름을 지정한다. 예를 들어 `부록: appendix`이면 `부록 1`은 `appendix-1`이 된다. 주소용 이름이 없는 번호는 라벨이나 제목으로 주소를 만든다. 프로젝트 문서가 하나이면 장별 페이지를 사이트 루트에 둔다. 기본값 `labels`는 라벨과 제목으로 주소를 만든다.

```yaml
version: 1
shortTitle: FSK 규정
addresses: numbers
slugs:
  부록: appendix
```

함수의 웹 표시는 `functions`에 지정한다. PDF에는 프로젝트의 Typst `header-includes`에서 같은 표기를 처리하는 show 규칙을 지정한다. 웹의 px를 Typst의 pt 단위로 옮길 때는 0.75를 곱한다. 함수의 웹 설정만으로 PDF를 변경하지 않는다.

```yaml
version: 1
variables:
  gap: 2.5pt
functions:
  document-header:
    tag: header
    style:
      text-align: center
      margin-block: 2rem
  revision-note:
    tag: span
    style:
      color: "#0000ff"
  section-title:
    tag: h2
    style:
      text-align: center
  writing-field:
    tag: span
    style:
      display: inline-block
      border-bottom: 1px solid currentColor
      min-width: 4em
```

함수 이름은 프로젝트에서 정한다. 위 예제는 `#revision-note[내용]`을 파란색 인라인 글자로 표시한다. 다른 함수 안이나 표 안에 있는 호출도 같은 규칙을 사용한다. 본문은 뒤따르는 `[...]` 또는 괄호 안의 콘텐츠 인수 `([…])`로 전달할 수 있다. 정의하지 않은 함수는 내용을 보존하고 미지원 경고를 표시한다. 잘못된 YAML이나 허용하지 않는 설정은 파일 경로가 포함된 경고로 표시한다.

`tag`는 `span`, `strong`, `em`, `u`, `small`, `div`, `p`, `section`, `header`, `footer`, `aside`, `blockquote`, `h1`~`h6`를 지원한다. 문장 안에서 사용하는 함수는 인라인 태그를 선택한다. 제목 태그는 고유한 앵커를 받아 웹 목차와 검색에 포함된다. 장별 페이지 경계는 기존 Markdown 제목을 유지한다.

`style`은 요소 자체에 적용하는 선언이다. 색상, 글꼴 크기·굵기·스타일·종류, 자간·줄 높이, 정렬·장식·공백 처리, `display`, 수직 정렬, 너비·높이와 최솟값·최댓값, 여백·안쪽 여백, 테두리·모서리 반경을 지원한다. 지원하는 정확한 속성은 `packages/codec/src/web-format.ts`의 스키마에 있다. 숫자는 문자열과 숫자 형식 모두 사용할 수 있다. 임의 HTML, JavaScript, CSS 선택자, URL과 추가 CSS 선언은 받지 않는다.

기본 Typst 요소는 별도 함수 등록 없이 처리한다.

- `text`: `weight`, `size`, `tracking`, `fill`, `style`의 리터럴 값을 웹 스타일로 옮긴다.
- `align`: `left`, `center`, `right`, `justify`를 정렬로 옮긴다.
- `h`, `v`: 고정 길이와 `2 * gap` 형태의 곱셈을 공백으로 옮긴다. `variables`에는 해당 계산에 사용할 값을 명시한다. `1fr` 같은 지면 채우기 간격과 페이지 나눔은 웹 페이지에 강제하지 않는다.
- 중첩된 표·강조·밑줄·참조·프로젝트 번호 설정도 기존 변환기를 사용한다.

이 기능은 Typst 코드를 실행하지 않는다. 반복문, 조건문, 프로젝트 함수 내부 계산이나 외부 모듈을 자동 해석하지 않으며, 웹 정의에 없는 스타일도 자동 추론하지 않는다. 웹용 정의는 PDF 입력을 바꾸지 않는다. PDF용 함수는 기존 Typst 템플릿에서 관리하고, 번호·참조 표시는 기존 공통 번호 설정을 계속 사용한다.
