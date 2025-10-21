# 프로젝트 완료 보고서

## 1. 프로젝트 개요
- 학사 일정 관리 웹 애플리케이션의 시간표 입력/수정, 조회, 데이터 관리 기능을 확장했습니다.
- 백엔드(Express + SQLite)와 프런트엔드(React) 전반에 걸쳐 데이터 구조 개선, UI/UX 향상, 엑셀 기반 데이터 업로드 체계를 정비했습니다.

## 2. 주요 개선 사항
### 2.1 백엔드
- subjects 테이블에 assigned_hours 컬럼을 도입하고 professor_subjects 매핑 테이블을 추가하여 과목 배정시간 및 교수-과목 다대다 관계를 관리합니다.
- /api/upload 엔드포인트를 업로드 유형별(schedule, subject, professor) 파싱 및 검증 로직으로 확장했습니다.
  - 시간표 업로드: 기존 레코드 삭제 후 날짜/교시/과목/교수 정보를 일괄 삽입.
  - 교과목 업로드: 배정시간 필수 검증, 과목코드 선택 반영, 오류 행 집계.
  - 교수 업로드: 담당 과목 목록을 분리해 매핑 테이블에 저장하고, 미등록 과목과 담당 과목 미지정 교수 경고를 반환.
- /api/subjects, /api/professors 조회 API가 배정시간과 담당 과목 정보를 함께 제공하도록 확장되었습니다.
- 스키마 초기화 시 순차 실행을 보장하여 subjects 테이블 누락 시 발생하던 SQLite 오류를 방지했습니다.

#### API 명세 요약
| 메서드 | 엔드포인트 | 설명 |
| --- | --- | --- |
| `POST` | `/api/upload` | FormData(`type`, `file`)를 받아 시간표/교수/교과목 데이터를 일괄 등록하고 필요한 검증/경고를 수행합니다. |
| `GET` | `/api/schedules` | 교수, 기간 필터가 가능한 시간표 조회 API로 월·주 캘린더에서 사용합니다. |
| `POST` | `/api/schedules` | 시작~종료 교시 범위를 포함한 시간표 단건 등록 API이며, 충돌 시 409를 반환합니다. |
| `PUT` | `/api/schedules/:id` | 드래그 앤 드롭 수정에 사용되는 일정 업데이트 API입니다. |
| `GET` | `/api/timeslots` | `일정.xlsx`에서 교시별 시작/종료 시간을 읽어와 ScheduleEntry 등에 제공됩니다. |
| `GET` | `/api/subjects` | 과목명, 배정시간, 과목코드를 반환합니다. |
| `GET` | `/api/professors` | 교수명, 학과, 담당 과목 목록을 반환해 선택형 입력에 활용합니다. |
| `POST` | `/api/events` | 교수 연차 등록과 시간표 이동을 처리하며, 충돌 검증을 포함합니다. |
| `GET` | `/api/events` | 등록된 연차/이벤트 목록을 조회합니다. |
| `POST` | `/api/schedules/bulk-update` | 특정 날짜의 시간표를 다른 날짜로 일괄 이동/복사합니다. |

### 2.2 프런트엔드
- 데이터 관리 화면에 업로드 유형 선택(시간표, 교과목, 교수) 및 필수 컬럼 안내를 추가하고, 버튼 레이아웃을 개선해 모바일/데스크톱 모두에서 텍스트가 한 줄로 유지되도록 수정했습니다.
- 시간표 입력 화면에서 시작/종료 교시 범위 입력을 지원하며, 과목/교수 정보를 서버에서 불러와 드롭다운으로 선택할 수 있게 변경했습니다.
  - 과목 드롭다운에는 배정시간을 표시하고, 선택한 과목을 담당하는 교수를 우선 정렬합니다.
- 시간표 조회 화면에서 월 뷰 “더 보기” 혹은 일정 선택 시 항상 해당 주간 뷰로 전환되도록 개선했습니다.
- UI 전반에 오류/성공 메시지를 정비하여 사용자 피드백을 명확히 전달합니다.

#### 컴포넌트 구조
```
frontend/src/App.jsx
└─ components/
   ├─ Dashboard.jsx
   ├─ DataManagement.jsx
   ├─ ScheduleEntry.jsx
   ├─ ScheduleModification.jsx
   ├─ ScheduleView.jsx
   ├─ BulkScheduleUpdate.jsx
   ├─ LeaveManagement.jsx
   └─ Header.jsx 외 공통 UI
```

- `Dashboard.jsx`: 사이드 메뉴와 섹션 전환을 담당하는 허브 컴포넌트입니다.
- `DataManagement.jsx`: 엑셀 업로드 유형 선택 및 업로드 결과 피드백을 제공해 데이터 정합성을 확보합니다.
- `ScheduleEntry.jsx`: 시간표 신규 입력 폼으로, 과목/교수 선택과 교시 범위 검증 로직을 포함합니다.
- `ScheduleModification.jsx`: 캘린더 드래그 앤 드롭을 통해 기존 일정을 이동/수정합니다.
- `ScheduleView.jsx`: 월·주·일 뷰 캘린더를 제공하며, 더 보기/일정 선택 시 주간 뷰로 라우팅합니다.
- `BulkScheduleUpdate.jsx`: 특정 날짜 범위의 일정을 일괄 복사/이동하는 보조 도구입니다.
- `LeaveManagement.jsx`: 교수 연차 등록 시 시간표 충돌 검증 및 재배정 기능을 제공합니다.
- `Header.jsx` 외 공통 UI: 전체 레이아웃과 내비게이션을 구성해 일관된 UX를 유지합니다.

## 3. 데이터베이스 명세
| 테이블 | 주요 컬럼 | 설명 |
| --- | --- | --- |
| schedules | id(PK), date(TEXT), time(TEXT), subject(TEXT), professor(TEXT) | 일자·교시·과목·교수 단위의 기본 시간표 데이터. |
| events | id(PK), title(TEXT), start_date(TEXT), end_date(TEXT), professor(TEXT), reschedule_date(TEXT), reschedule_time(TEXT) | 교수 연차/이벤트 관리 및 일정 변경 정보를 저장. |
| subjects | id(PK), name(TEXT, UNIQUE), assigned_hours(REAL), code(TEXT) | 과목 기본 정보와 배정시간, 선택 과목코드 관리. |
| professors | id(PK), name(TEXT, UNIQUE), department(TEXT) | 교수 기본 정보(이름, 학과) 관리. |
| professor_subjects | professor_id(FK), subject_id(FK), PRIMARY KEY(professor_id, subject_id) | 교수와 담당 과목 간 다대다 매핑 테이블. FK 제약으로 professors/subjects 참조. |

## 4. 엑셀 업로드 명세 요약
| 업로드 유형 | 필수 컬럼 | 선택 컬럼 | 비고 |
| --- | --- | --- | --- |
| 시간표 | 일자, 교시, 과목, 교수 | 없음 | 일자는 YYYY-MM-DD 또는 Excel 날짜 형식을 허용 |
| 교과목 | 과목명, 배정시간 | 과목코드 | 배정시간은 숫자(시간 단위)로 입력 |
| 교수 | 교수명, 담당과목 | 학과 | 여러 과목은 쉼표로 구분, 과목명은 교과목 업로드와 일치 필요 |

## 5. 테스트 및 확인 사항
- 자동화 테스트는 구성되어 있지 않아 수동 검증을 수행했습니다.
- 배포 전 아래 항목의 수동 테스트를 권장합니다.
  1. 세 가지 업로드 유형에 대해 샘플 엑셀 파일을 업로드해 정상 처리 및 경고 메시지를 확인.
  2. 시간표 입력 화면에서 교시 범위와 교수/과목 선택 흐름 검증.
  3. 시간표 조회 화면에서 월 뷰 “더 보기” 및 일정 선택 시 주간 뷰 전환 확인.

## 6. 향후 제안
- 업로드 검증 로직에 대한 단위 테스트 및 샘플 엑셀 템플릿 제공.
- 교수/과목 데이터가 없을 때의 사용자 안내(예: 빈 상태 가이드) 추가.
- 시간표 입력 시 배정시간과 실제 수업 시간의 일관성 검증 로직 도입을 고려.

## 7. 결론
이번 작업을 통해 시간표 관리 애플리케이션이 다중 데이터셋을 안정적으로 다루고, 교수·과목 정보를 체계적으로 연계하며, 사용자 경험을 개선할 수 있는 기반이 마련되었습니다. 이후 제안된 보완 작업을 진행하면 운영 안정성과 데이터 품질을 더욱 높일 수 있습니다.

## 8. 프로젝트 흐름 (Mermaid)
```mermaid
flowchart TD
  subgraph Upload[데이터 업로드]
    U1["엑셀 업로드\n(시간표/교수/교과목)"] --> U2[/프런트엔드 DataManagement 컴포넌트/]
    U2 -->|FormData + type| U3[/백엔드 /api/upload/]
    U3 -->|정합성 검증| DB[(SQLite DB)]
  end

  subgraph Management[시간표 관리]
    E1[사용자] -->|과목/교수 선택| E2[/프런트엔드 ScheduleEntry/]
    E2 -->|POST /api/schedules| B1[/백엔드 스케줄 API/]
    B1 -->|삽입/충돌 검사| DB

    M1[사용자] -->|드래그 앤 드롭| M2[/ScheduleModification/]
    M2 -->|PUT /api/schedules/:id| B1
    B1 -->|업데이트 후 재조회| M2
  end

  subgraph View[조회/일정 관리]
    V1[사용자] --> V2[/ScheduleView/]
    V2 -->|GET /api/schedules| B2[/백엔드 조회 API/]
    B2 --> DB
    DB -->|시간표 데이터| V2

    V1 --> A1[/LeaveManagement 등 기타 모듈/]
    A1 -->|GET/POST| B3[/백엔드 이벤트 API/]
    B3 --> DB
  end

  Upload --> Management
  Management --> View
  View --> Upload
```

![프로젝트 전체 흐름](./흐름도.png)
