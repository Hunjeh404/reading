# 연서일보

가족이 고른 신문 기사를 읽고 낱말 뜻을 살펴본 뒤 두 문제를 푸는 정적 웹 앱입니다. 월간 발도장은 한국 시간으로 두 문제를 모두 마친 날에 찍힙니다.

## 사용

HTTPS 사이트의 루트 또는 하위 폴더에 이 저장소를 그대로 배포합니다. Supabase Google 로그인 시 정확한 배포 경로(끝의 슬래시 포함)를 Auth → URL Configuration → Redirect URLs에 등록합니다. 개발할 때는 python3 -m http.server 8080을 실행해 등록된 로컬 주소를 사용합니다.

## 운영

공개 저장소입니다. 기사·정답·이메일·학습 기록과 비밀키를 커밋하지 않습니다. 공개 가능한 클라이언트 키만 사용하고, DB에 등록된 가족 계정에 한해 자료를 읽습니다. 기사 등록 전 [NEWS_RULES.md](NEWS_RULES.md)를 읽으세요.

## 테스트

Node.js 20 이상에서 `node --test tests/*.mjs`로 채점과 출제 검사를 실행합니다. 앱은 번들링 없이 구동합니다. 로그인 모듈의 재빌드 방법은 vendor/README.md에 있습니다.

## 가족 프로필

로그인한 부모와 연서가 왼쪽 위에서 전환합니다. 아빠 계정에서는 아빠와 연서, 엄마 계정에서는 엄마와 연서만 사용할 수 있습니다. 두 부모 계정은 연서의 기록을 공유하며 각자의 기록은 해당 부모만 볼 수 있습니다. 첫 사용 시 연서를 선택하고, 브라우저가 계정별 마지막 선택을 기억합니다. 로그아웃하면 그 계정의 선택을 초기화합니다. 읽는 중에 바꾸면 다음 사람의 읽음 상태가 바뀌지 않도록 목록으로 돌아갑니다.

새 DB에 한해서 db/schema.sql, db/parent-progress.sql, db/parent-scope.sql 순서로 적용한 다음 신원이 확인된 두 계정의 reading_access.parent_profile에 각각 dad, mom을 지정합니다. 계정 정보는 비공개로 관리합니다. 연서의 기존 기록은 reading_progress에, 부모 기록은 reading_parent_progress에 저장합니다.

다른 아이는 자기 계정으로 혼자 읽습니다. db/kids.sql을 적용한 뒤 reading_kids에 아이 id와 이름을, 그 아이 계정의 reading_access.child에 아이 id를 넣습니다. 아이 계정은 전환 버튼 없이 그 아이로만 읽고 기록은 reading_kid_progress에 저장합니다. 연서의 기록은 부모 계정만 읽습니다. 부모 계정은 ‘학습기록’에서 연서와 reading_watch에 연결된 아이의 기록을 함께 봅니다. parent_profile과 child가 모두 비어 있고 reading_watch에만 연결된 계정은 ‘학습기록’에서 연결된 아이의 기록만 봅니다. 아이 이름과 연결 정보는 비공개로 관리합니다.
