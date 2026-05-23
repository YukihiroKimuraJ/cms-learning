/**
 * app.js
 *
 * cms-client.js を使ってコンテンツを取得し、画面に表示するロジック
 */

// ---- DOM 要素の参照 ----
const articleListEl = document.getElementById("article-list");
const articleDetailEl = document.getElementById("article-detail");
const loadingEl = document.getElementById("loading");
const errorEl = document.getElementById("error");
const requestLogEl = document.getElementById("request-log");

// ---- 状態管理 ----
let currentPage = 1;

// =============================================================
// 初期化: ページ読み込み時に記事一覧を取得
// =============================================================
document.addEventListener("DOMContentLoaded", () => {
  loadArticles();

  document.getElementById("btn-prev").addEventListener("click", () => {
    if (currentPage > 1) { currentPage--; loadArticles(); }
  });
  document.getElementById("btn-next").addEventListener("click", () => {
    currentPage++;
    loadArticles();
  });
});

// =============================================================
// 記事一覧の取得と表示
// =============================================================
async function loadArticles() {
  showLoading(true);
  articleDetailEl.hidden = true;
  articleListEl.innerHTML = "";
  logRequest("GET", `/posts?_limit=5&_page=${currentPage}`);

  try {
    // ① API を呼ぶ (cms-client.js の関数を使用)
    const articles = await getArticles({ limit: 5, page: currentPage });

    // ② レスポンスを画面に反映
    renderArticleList(articles);
    logResponse(200, articles);

  } catch (err) {
    showError(err);
    logResponse(err.status || "ERR", err.message);
  } finally {
    showLoading(false);
  }

  document.getElementById("page-num").textContent = `ページ ${currentPage}`;
}

// =============================================================
// 記事詳細の取得と表示
// =============================================================
async function loadArticleDetail(id) {
  showLoading(true);
  articleDetailEl.hidden = true;
  logRequest("GET", `/posts/${id}`);
  logRequest("GET", `/users/<userId>  ← 著者情報も並行取得`);

  try {
    // ③ 記事と著者を「並行」で取得 (Promise.all)
    //    CMS でよくあるパターン: メインコンテンツ + 関連データを同時に取る
    const [article, comments] = await Promise.all([
      getArticle(id),
      getComments(id),
    ]);

    // 著者情報はネストして取得
    const author = await getAuthor(article.userId);

    renderArticleDetail(article, author, comments);
    logResponse(200, { article, author, commentCount: comments.length });

  } catch (err) {
    showError(err);
    logResponse(err.status || "ERR", err.message);
  } finally {
    showLoading(false);
  }
}

// =============================================================
// レンダリング
// =============================================================
function renderArticleList(articles) {
  articleListEl.innerHTML = articles.map(a => `
    <li class="article-item" onclick="loadArticleDetail(${a.id})">
      <span class="article-id">#${a.id}</span>
      <span class="article-title">${a.title}</span>
      <span class="article-arrow">→</span>
    </li>
  `).join("");
}

function renderArticleDetail(article, author, comments) {
  articleDetailEl.hidden = false;
  articleDetailEl.innerHTML = `
    <button onclick="articleDetailEl.hidden=true">← 一覧に戻る</button>
    <h2>${article.title}</h2>
    <div class="meta">
      著者: <strong>${author.name}</strong>
      (${author.email}) &nbsp;|&nbsp; コメント: ${comments.length}件
    </div>
    <p>${article.body}</p>
    <details>
      <summary>コメントを見る (${comments.length}件)</summary>
      ${comments.map(c => `
        <div class="comment">
          <strong>${c.name}</strong>
          <p>${c.body}</p>
        </div>
      `).join("")}
    </details>
    <details>
      <summary>生のレスポンスJSON (API の構造を確認)</summary>
      <pre>${JSON.stringify(article, null, 2)}</pre>
    </details>
  `;
  articleDetailEl.scrollIntoView({ behavior: "smooth" });
}

// =============================================================
// ユーティリティ
// =============================================================
function showLoading(on) {
  loadingEl.hidden = !on;
  errorEl.hidden = true;
}

function showError(err) {
  errorEl.hidden = false;
  errorEl.textContent = err.message + (err.hint ? `\nヒント: ${err.hint}` : "");
}

function logRequest(method, path) {
  const line = document.createElement("div");
  line.className = "log-req";
  line.textContent = `→ ${method} ${path}`;
  requestLogEl.prepend(line);
}

function logResponse(status, data) {
  const line = document.createElement("div");
  line.className = status === 200 ? "log-ok" : "log-err";
  const preview = typeof data === "object"
    ? JSON.stringify(data).slice(0, 80) + "..."
    : data;
  line.textContent = `← ${status}  ${preview}`;
  requestLogEl.prepend(line);
}
