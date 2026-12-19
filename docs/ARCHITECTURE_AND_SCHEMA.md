# 오픽(OPIc) & 영어 회화 앱 아키텍처 및 데이터 양식

이 문서는 **안드로이드 오프라인 로컬형 영어 학습 앱(PWA)**을 만들기 위한 기본 아키텍처와 3대 학습 콘텐츠(단어, 기본 문법, 영어식 표현)의 데이터 양식을 정의합니다.

---

## 1. 추천 기술 방식 요약 (PWA 오프라인 로컬형)

- **실행 형태**: HTML/CSS/JavaScript 기반 웹앱 (**React + Vite + PWA**)
  - 안드로이드 크롬에서 **"홈 화면에 추가"**를 선택하면 일반 앱처럼 아이콘이 생성되고 전체 화면으로 실행됩니다.
  - 최초 1회 로드 이후 인터넷이 없는 환경에서도 **완전 오프라인**으로 동작합니다.
  - 추후 필요 시 `Capacitor`를 이용해 거의 수정 없이 안드로이드 `.apk` 파일로 변환할 수 있습니다.
- **로컬 데이터 저장소**: **IndexedDB / localStorage**
  - 학습 진도, 오답 노트, 사용자가 직접 추가한 영어식 표현이 기기 내부에 영구 저장됩니다.
- **음성 발음 (TTS)**: 브라우저 내장 **Web Speech API**
  - 별도 서버 비용 없이 기기 내장 영어 원어민 발음으로 단어와 예문을 들을 수 있습니다.
- **데이터 관리**: **CSV(엑셀) / JSON 가져오기 및 내보내기**
  - 코드를 수정하지 않고도 엑셀로 정리한 단어·문법·표현 파일을 앱에 바로 불러올 수 있습니다.

---

## 2. 3대 학습 데이터 양식

### 2.1 단어 (`vocab`)
클래스카드형 플래시카드, 이미지 연상, 회화 예문, 퀴즈를 위한 단어 데이터 구조입니다.

| 필드명 | 한글 설명 | 필수 여부 | 작성 예시 |
| :--- | :--- | :---: | :--- |
| `id` | 고유 번호 (중복 불가) | 필수 | `v001` |
| `word` | 영단어 | 필수 | `cozy` |
| `part_of_speech` | 품사 (`noun`, `verb`, `adj`, `adv`, `phrase` 등) | 필수 | `adj` |
| `phonetic` | 발음기호 | 선택 | `/ˈkoʊzi/` |
| `meaning_ko` | 핵심 한국어 뜻 | 필수 | `아늑한, 포근한` |
| `opic_topic` | 오픽 주제 태그 | 필수 | `집/동네` |
| `level` | 난이도 (`IM`, `IH`, `AL` 등) | 선택 | `IM` |
| `image_keyword` | 연상 이미지 검색/생성 키워드 | 선택 | `warm living room sofa blanket` |
| `image_url` | 이미지 경로 또는 URL (비워두면 키워드 기반/아이콘 표시) | 선택 | `/images/vocab/v001.jpg` |
| `memory_tip` | 이미지·어원·상황 연상 암기 팁 | 선택 | `따뜻한 담요를 덮고 소파에 앉아 있는 코지(cozy)한 거실` |
| `example_en` | 오픽·회화 실전 영어 예문 | 필수 | `My living room is small, but it feels really cozy.` |
| `example_ko` | 예문 한국어 해석 | 필수 | `우리 집 거실은 작지만 정말 아늑한 느낌이 들어요.` |
| `nuance_note` | 회화 뉘앙스 및 활용 팁 | 선택 | `집, 카페, 방 분위기를 묘사할 때 warm/comfortable보다 훨씬 자연스러운 표현` |
| `synonyms` | 유의어 (쉼표 또는 `\|` 구분) | 선택 | `comfortable\|warm\|snug` |

---

### 2.2 기본 문법 (`grammar`)
오픽 및 영어 회화에서 자주 틀리는 문법 포인트를 짧게 익히고 미니 드릴로 확인하는 구조입니다.

| 필드명 | 한글 설명 | 필수 여부 | 작성 예시 |
| :--- | :--- | :---: | :--- |
| `id` | 고유 번호 (중복 불가) | 필수 | `g001` |
| `category` | 문법 영역 (시제, 전치사, 조동사, 연결어 등) | 필수 | `시제/과거습관` |
| `title` | 문법 레슨 제목 | 필수 | `used to + 동사원형` |
| `opic_use_case` | 오픽에서 쓰이는 상황 | 필수 | `어린 시절이나 과거 경험 묘사` |
| `summary_ko` | 핵심 개념 1~2줄 요약 | 필수 | `과거에는 자주 했지만 지금은 하지 않는 습관이나 상태를 말할 때 사용합니다.` |
| `wrong_example` | 한국인이 자주 틀리는 어색한 문장 (콩글리시) | 선택 | `I was go to the park every weekend when I was young.` |
| `right_example` | 자연스러운 영어 문장 | 필수 | `I used to go to the park every weekend when I was young.` |
| `right_example_ko` | 자연스러운 문장의 한국어 해석 | 필수 | `어렸을 때 매주 주말마다 공원에 가곤 했어요.` |
| `quiz_type` | 퀴즈 유형 (`choice`: 객관식, `blank`: 빈칸, `order`: 어순배열) | 필수 | `choice` |
| `quiz_question` | 퀴즈 문제 | 필수 | `다음 중 "예전에는 커피를 자주 마셨다"로 가장 자연스러운 문장은?` |
| `quiz_options` | 객관식 보기 (`\|`로 구분) | 선택 | `I used to drink coffee a lot.\|I use to drinking coffee a lot.\|I was used to drink coffee.` |
| `quiz_answer` | 정답 (보기 텍스트 또는 빈칸 정답) | 필수 | `I used to drink coffee a lot.` |
| `quiz_explanation` | 정답 해설 | 필수 | `과거의 습관은 'used to + 동사원형'으로 표현합니다.` |

---

### 2.3 영어식 표현 (`expressions`)
오픽 주제별 만능 패턴, 필러(말문 트기), 직역투 탈출 표현을 정리하는 구조입니다.

| 필드명 | 한글 설명 | 필수 여부 | 작성 예시 |
| :--- | :--- | :---: | :--- |
| `id` | 고유 번호 (중복 불가) | 필수 | `e001` |
| `opic_topic` | 오픽 주제 또는 용도 (`필러`, `집/동네`, `여가`, `돌발` 등) | 필수 | `필러/말문트기` |
| `pattern_en` | 핵심 영어식 표현/패턴 | 필수 | `To be honest, ...` |
| `meaning_ko` | 한국어 의미 | 필수 | `솔직히 말하면, ...` |
| `literal_vs_natural` | 직역투(어색한 표현) vs 영어식 표현 비교 | 선택 | `I say honestly (X) → To be honest (O)` |
| `dialogue_q` | 오픽 예상 질문 또는 대화 맥락 | 선택 | `What do you usually do on weekends?` |
| `dialogue_a_en` | 표현이 적용된 영어 답변 예문 | 필수 | `To be honest, I usually just stay home and recharge.` |
| `dialogue_a_ko` | 답변 예문 한국어 해석 | 필수 | `솔직히 말하면, 저는 보통 그냥 집에 있으면서 재충전해요.` |
| `usage_tip` | 사용 시 주의점/억양 팁 | 선택 | `생각할 시간을 벌면서 자연스럽게 답변을 시작할 때 쓰기 좋습니다.` |
| `is_custom` | 사용자 직접 추가 여부 (`true` / `false`) | 선택 | `false` |

---

## 3. 학습 진도 및 복습 기록 (`user_progress`) 개요

앱 내부(IndexedDB)에서 자동으로 기록·관리하는 사용자별 학습 상태 구조입니다. 사용자가 CSV로 직접 작성할 필요는 없습니다.

| 필드명 | 설명 | 값 예시 |
| :--- | :--- | :--- |
| `item_type` | 학습 항목 종류 | `vocab` \| `grammar` \| `expression` |
| `item_id` | 해당 항목의 `id` | `v001`, `g001`, `e001` |
| `status` | 학습 상태 | `new` (미학습), `learning` (학습중), `mastered` (암기완료) |
| `ease_factor` | 망각곡선(SRS) 난이도 계수 | `2.5` (기본값) |
| `interval_days` | 다음 복습까지의 간격(일) | `1`, `3`, `7`, `14` |
| `next_review_at` | 다음 복습 예정 시각 (ISO 8601) | `2026-12-21T09:00:00+09:00` |
| `wrong_count` | 누적 오답 횟수 | `2` |

---

## 4. 비개발자를 위한 CSV(엑셀) 데이터 편집 가이드

`data/templates/` 폴더 안의 `.csv` 파일을 Windows 엑셀에서 열어 직접 단어·문법·표현을 추가할 수 있습니다.

1. **파일 열기**: `vocab_template.csv`, `grammar_template.csv`, `expressions_template.csv` 파일을 더블클릭해 엑셀로 엽니다. (한글이 깨지지 않도록 `UTF-8 BOM` 인코딩으로 저장되어 있습니다.)
2. **행 추가하기**: 기존 예시 행 아래에 새로운 줄을 추가하며 내용을 입력합니다.
   - `id`는 기존 번호와 겹치지 않게 `v003`, `v004`처럼 순서대로 적어주세요.
3. **구분자 규칙**:
   - 문장 안에 쉼표(`,`)가 들어가도 엑셀에서 일반 입력 후 저장하면 자동으로 큰따옴표(`"..."`)로 감싸 처리됩니다.
   - 객관식 보기(`quiz_options`)나 유의어(`synonyms`)처럼 여러 항목을 한 칸에 넣을 때는 **세로 막대(`|`)**로 구분해 주세요. (예: `보기1|보기2|보기3`)
4. **저장하기**: 엑셀에서 저장(`Ctrl + S`)할 때 **"CSV UTF-8(쉼표로 분리)(*.csv)"** 형식을 유지해서 저장하면 앱에서 바로 불러올 수 있습니다.
