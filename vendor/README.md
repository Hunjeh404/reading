Google 로그인과 데이터 API용 Supabase JS v2.120.0을 로컬에서 제공합니다. 재빌드는 비어 있는 임시 폴더에서 아래 명령을 실행한 뒤 auth.js를 vendor/에 복사합니다.

```sh
npm install @supabase/supabase-js@2.120.0 esbuild@0.28.2
echo "export {createClient} from '@supabase/supabase-js'" > sdk.js
./node_modules/.bin/esbuild sdk.js --bundle --minify --format=esm --outfile=auth.js
```
