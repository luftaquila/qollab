# 프로젝트 웹 서식

프로젝트 루트의 `_qollab-web.yml`에 사용자 정의 Typst 함수의 웹 표시를 지정한다. 파일 패널에서 YAML 파일로 생성·편집하며 저장하면 편집자의 웹 미리보기와 해당 프로젝트의 VitePress 발행물에 적용된다. 공동 편집자는 프로젝트 변경 이벤트로 새 정의를 받는다. 발행물은 저장 후 재빌드되며, 프로젝트 ZIP에도 이 파일이 포함된다.

`chips`에 등록한 이름은 본문과 제목의 `[이름]`을 텍스트 칩으로 표시한다. 원문과 번호, 참조는 유지하며 코드, 링크와 이스케이프한 대괄호에는 적용하지 않는다. 칩은 Pretendard 글꼴을 사용하며, 발행물과 오프라인 웹 내보내기에 같은 글꼴을 포함한다. 색상은 6자리 HEX 값으로 지정한다. `dark`를 지정하면 다크 테마에서 해당 색상을 사용하고, 생략하면 기본 색상을 사용한다. 브라우저 인쇄는 기본 색상을 사용한다.

```yaml
version: 1
chips:
  EV:
    color: "#1E40AF"
    background: "#DBEAFE"
    border: "#93C5FD"
    dark:
      color: "#93C5FD"
      background: "#1F2739"
      border: "#93C5FD"
```

인용 블록(`>`)의 마지막 문단이 칩으로 끝나면 인용 블록 전체를 그 칩의 색으로 표시한다. 바탕은 칩 바탕색을 옅게, 왼쪽 선은 칩 테두리색을 사용하며 다크 테마와 인쇄에서도 칩과 같은 색 전환을 따른다. 예를 들어 `> 본문. [2028년 도입]`은 `2028년 도입` 칩 색의 패널이 된다. 칩으로 끝나지 않는 인용 블록은 기본 모양을 유지한다.

`chipStyle`에서 모든 칩의 굵기와 치수를 지정할 수 있다. 아래 예제는 테두리 없는 배지이다. 글자 크기는 12px로 고정하며 `lineHeight`는 배수, 나머지 치수는 px이다. `fontWeight`는 실제 글꼴을 포함하는 500과 700을 지원한다. 생략하면 굵기 700, 줄 높이 1.2, 세로 여백 1px, 가로 여백 5px, 테두리 1px, 모서리 반경 4px를 사용한다.

칩 상자는 주변 글자의 글꼴을 그대로 쓰고, 칩 글자만 12px 칩 글꼴로 표시한다. 칩은 기본적으로 주변 글자의 x-height 가운데에 맞춘다. `chipStyle.centerY`를 지정하면 칩의 세로 중심을 주변 글자 크기의 그 비율만큼 기준선 위에 둔다. 예를 들어 `centerY: 0.367`은 Apple SD Gothic Neo 한글 글자 윤곽의 세로 중심이다. 이 비율은 글자 크기에 비례하므로 본문과 제목에 같은 값을 쓴다. `chipStyle.offsetY`는 그 위치에서 칩 전체를 px 단위로 더 옮기며 기본값은 -1.5px이다. `centerY`를 쓸 때는 보통 0으로 둔다. 각 칩의 `textOffsetX`, `textOffsetY`는 칩 안 글자의 위치를 조정하며 기본값은 0이다. 글꼴의 메트릭과 실제 글자 윤곽이 다른 경우 렌더링 결과를 확인해 조정한다.

```yaml
chipStyle:
  fontWeight: 500
  lineHeight: 1.6
  paddingX: 8
  paddingY: 4
  radius: 6
  borderWidth: 0
```

PDF에는 프로젝트의 Typst `header-includes`에서 같은 표기를 처리하는 show 규칙과 색상, 글꼴, 치수를 지정한다. 웹의 px를 Typst의 pt 단위로 옮길 때는 0.75를 곱한다. 이 웹 설정만으로 PDF를 변경하지 않는다.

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
