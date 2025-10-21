# 프로젝트 환경설정 가이드 (Setup Guide)

본 문서는 '시간표 관리 시스템' 개발 환경을 설정하는 과정을 안내합니다.

## 1. 사전 준비 사항 (Prerequisites)

- **Node.js & npm**: 백엔드 및 프론트엔드 실행 환경. [Node.js 공식 웹사이트](https://nodejs.org/)에서 LTS 버전을 설치하세요. (npm은 Node.js 설치 시 자동으로 설치됩니다.)
- **코드 에디터**: Visual Studio Code, WebStorm 등 원하는 코드 에디터를 설치합니다.

## 2. 프로젝트 구조

프로젝트는 다음과 같은 폴더 구조를 가집니다. 프로젝트 루트 폴더(`time4`) 내에 `backend`와 `frontend` 폴더를 생성하여 각각의 소스코드를 관리합니다.

```
d:\test4\time4\
├── backend\      # Node.js 백엔드 서버
├── frontend\      # React 프론트엔드
├── 과목.xlsx
├── 시간표.xlsx
├── prd.md
└── setup.md
```

## 3. 백엔드 설정 (Backend Setup)

1.  **백엔드 폴더로 이동**

    ```bash
    cd backend
    ```

2.  **npm 프로젝트 초기화**

    ```bash
    npm init -y
    ```

3.  **필요한 라이브러리 설치**

    -   `express`: 웹 서버 프레임워크
    -   `sqlite3`: SQLite 데이터베이스 드라이버
    -   `sqlite`: SQLite 쿼리를 위한 라이브러리
    -   `cors`: Cross-Origin Resource Sharing 처리를 위함
    -   `multer`: 파일(Excel) 업로드 처리를 위함
    -   `xlsx`: Excel 파일을 읽고 파싱하기 위함

    ```bash
    npm install express sqlite3 sqlite cors multer xlsx
    ```

4.  **(선택) `nodemon` 설치**
    소스 코드 변경 시 서버를 자동으로 재시작해주는 개발용 도구입니다.

    ```bash
    npm install nodemon --save-dev
    ```

5.  **`package.json` 스크립트 추가**
    `backend/package.json` 파일을 열어 `scripts` 부분을 다음과 같이 수정합니다.

    ```json
    "scripts": {
      "start": "node server.js",
      "dev": "nodemon server.js"
    },
    ```

## 4. 프론트엔드 설정 (Frontend Setup with Vite)

1.  **프로젝트 루트 폴더(`d:\test4\time4`)에서 Vite를 사용하여 React 앱 생성**

    ```bash
    npm create vite@latest frontend -- --template react
    ```

2.  **프론트엔드 폴더로 이동 및 의존성 설치**

    ```bash
    cd frontend
    npm install
    ```

3.  **Tailwind CSS 설치 및 설정**

    ```bash
    npm install -D tailwindcss postcss autoprefixer
    npx tailwindcss init -p
    ```

4.  **`tailwind.config.js` 파일 수정**
    `frontend/tailwind.config.js` 파일의 `content` 부분을 다음과 같이 수정하여 Tailwind CSS가 적용될 파일을 지정합니다.

    ```js
    content: [
      "./index.html",
      "./src/**/*.{js,ts,jsx,tsx}",
    ],
    ```

5.  **`src/index.css` 파일 수정**
    `frontend/src/index.css` 파일의 기존 내용을 모두 삭제하고 아래의 Tailwind 지시문을 추가합니다. 이 파일은 `src/main.jsx`에서 import하여 전역으로 사용합니다.

    ```css
    @tailwind base;
    @tailwind components;
    @tailwind utilities;
    ```

6.  **추가 라이브러리 설치**
    -   `axios`: 백엔드 API 통신
    -   `react-big-calendar`: 캘린더 UI 구현
    -   `moment`: `react-big-calendar`가 사용하는 날짜/시간 라이브러리
    -   `file-saver`, `xlsx`: Excel 내보내기 기능 구현

    ```bash
    npm install axios react-big-calendar moment file-saver xlsx
    ```

## 5. 데이터베이스 설정 (Database Setup)

- SQLite는 파일 기반 데이터베이스이므로 별도의 서버 설치가 필요 없습니다.
- 백엔드 서버가 처음 실행될 때 `backend` 폴더 내에 `database.sqlite` 와 같은 파일명으로 데이터베이스 파일이 자동으로 생성되도록 코드를 작성할 예정입니다.

## 6. 애플리케이션 실행

1.  **백엔드 서버 실행**
    -   `backend` 폴더에서 다음 명령어를 실행합니다. (기본 포트: `3001`)
    ```bash
    npm run dev
    ```

2.  **프론트엔드 개발 서버 실행**
    -   `frontend` 폴더에서 다음 명령어를 실행합니다. (기본 포트: `5173`)
    ```bash
    npm run dev
    ```

3.  웹 브라우저에서 `http://localhost:5173`으로 접속하여 애플리케이션을 확인합니다.

## 7. 초기 데이터 입력

- 애플리케이션 실행 후, 관리자 페이지(추후 구현)에 접속하여 `시간표.xlsx` 파일을 업로드하면 데이터베이스에 초기 데이터가 입력됩니다.
