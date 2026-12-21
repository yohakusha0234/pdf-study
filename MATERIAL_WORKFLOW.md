# 公式教材の収集と公開

重複のない公式問題を1,000問以上に増やします。地方公務員の高卒程度を最優先とし、国家公務員の高卒程度も調査します。SCOAは提供元や試験内容の異なる別枠で扱います。

## 教材更新と解説更新

- 教材担当は最新 `main` を取得し、未処理の教材PRと下の台帳を確認します。公式の試験名・年度・問題番号、問題と公式正答のURL、適用される利用条件、第三者権利を照合し記録します。転載許諾が確認できない本文・選択肢・図表は公開用データに含めません。
- 配布元が違う同一問題を確認するため、原本PDFのSHA-256、同一設問画像のハッシュ、再スキャン・並べ替え・同文の可能性がある設問の目視比較を行います。AIによる問題の創作や、元の画像・選択肢・公式正答の変更は行いません。
- 教材のブランチでは `catalog.json` と新規画像を追記し、この台帳を更新します。既存のカタログ項目と問題IDは保持します。新しい問題は解説の未対応一覧に自動で入り、解説は別ブランチで制作します。共通ファイルの変更が必要な場合は先行PRのマージ後に取り込み直します。
- `node scripts/solution-progress.cjs --baseline origin/main --allow-new-materials` で既存分との整合と完全一致重複を確認し、追加教材の表示・正答をテストします。マージ後はPagesの成功と `node scripts/solution-progress.cjs --live` を照合します。解説は [解説制作の手順](SOLUTION_WORKFLOW.md) を使います。

## 調査台帳

| 優先 | 出典 | 確認状況・次の確認 |
| --- | --- | --- |
| 地方・高校卒 | [横浜市公式例題](https://www.city.yokohama.lg.jp/city-info/saiyo-jinji/saiyo/saiyo-info/kako/r01-rei-kako-kou.html) | 公式問題・正答あり。対象PDFへの転載許諾の表示を確認できず、公開転用は保留。[サイトポリシー](https://www.city.yokohama.lg.jp/aboutweb/sitepolicy.html#3) |
| 地方・高校卒 | [静岡県公式例題](https://www.pref.shizuoka.jp/kensei/saiyoinfo/employ/info/1004010/index.html)・[熊本県公式例題](https://www.pref.kumamoto.jp/site/saiyou/262922.html) | 対象PDFの公開転載を許す条件を確認できず、公式リンクを保持。[静岡県の条件](https://www.pref.shizuoka.jp/about/link.html)・[熊本県の条件](https://www.pref.kumamoto.jp/soshiki/1/56078.html) |
| 地方・高校卒 | [鳥取県 高校卒業程度の教養例題](https://www.pref.tottori.lg.jp/282340.htm) | [公式PDF](https://www.pref.tottori.lg.jp/secure/1154979/03R7-kyouyou-kousotu.pdf) に9問と各正答あり。対象ページに自由利用の記載を確認できず、県の著作権規定に従い公開転載を保留。法令の認める範囲で、公式PDFを端末上の個人学習に利用できる。[著作権規定](https://www.pref.tottori.lg.jp/9314.htm) |
| 地方・高校卒 | [埼玉県 初級試験の教養例題](https://www.pref.saitama.lg.jp/f1903/saiyou/reidai.html#shokyuushiken) | [県の公表PDF](https://www.pref.saitama.lg.jp/documents/23014/16_s08_kyouyou.pdf) に3問。公式ページに正答位置の掲載案内あり。[県の転載条件](https://www.pref.saitama.lg.jp/a0301/tyosaku-rinku.html#tensai) は担当課の承認を求めるため、公開転載は保留。法令の認める範囲で端末上の個人学習に利用できる。 |
| 地方・高校卒 | [福岡市 初級等の公式例題](https://www.city.fukuoka.lg.jp/jinji-iinkai/ninyo/shisei/chuushokyuuannnai.html#mark05) | [公式教養PDF](https://www.city.fukuoka.lg.jp/jinji-iinkai/ninyo/shisei/documents/02_syokyu_kyoyo.pdf) に3問と各正答あり。個別の自由利用表示が確認できず、公開転載は保留。法令と配布条件の範囲で端末上の個人学習に利用できる。[市の著作権規定](https://www.city.fukuoka.lg.jp/sub/tyosakuken.html) |
| 国家・高卒 | [人事院 海上保安学校2024年度の基礎能力試験（特別）](https://www.jinji.go.jp/content/900035874.pdf) | 32ページの原本を取得。SHA-256 は `a6c268f7ebbff3f45b60b72f580b7932eb675e98cbe6b95e48d4dc867a500007`。32ページの公式正答表と照合。設問内・図に第三者の権利表記がないNo. 8〜12の5問を、人事院の公共データ利用規約準拠の条件で収録。設問範囲のみを画像として切り出し、出典を明示。ファイルハッシュとOCRで既存資料の近い候補を調べ、本文・設問条件を比較した。No. 13〜18も公式正答と照合し、設問・図に第三者の権利表記がないことを確認して追加。No. 15と既存の刑務官2024年度No. 15は冒頭が似るものの、前者は3回の出目の合計、後者は2回の出目の差を問う別問題。No. 20〜24・40を追加。公式正答表と照合し、第三者の権利表記がないことを目視で確認。OCRの近似候補は問題の条件と選択肢を比較した。No. 19はグラフの原データの利用条件の確認を先行し、No. 25・26を追加。23ページの問題と32ページの正答表（4・5）を照合し、両問の本文・選択肢に第三者の出典表示や図表がないことを確認した。既存の自然科学・人文科学とOCRの近い候補を比較した。No. 27〜32を追加。原本24〜26ページと32ページの公式正答表（3・3・1・1・4・2）を照合し、転載に関係する第三者の出典表示・図表がないことを確認した。既存の同分野と問題文を比較した。No. 33〜38を追加。原本27〜29ページと32ページの公式正答表（3・1・4・3・4・2）に照合し、設問内に第三者出典表示や図表がないことを確認した。同分野の既存問題とはOCRで近い候補の本文を比較した。No. 39は選択肢が第三者著作の日本語訳に触れているため、引用文の利用条件を確認するまで公開転載を保留し、公式PDFの30ページを個人学習の候補とする。[人事院の利用条件](https://www.jinji.go.jp/shinsei/notice.html)[公式掲載元](https://www.jinji.go.jp/saiyo/siken/mondairei/mondairei_31.html) |
| 地方・高校卒 | [千葉県 初級教養の例題](https://www.pref.chiba.lg.jp/jinji/ninyou/kakomondai.html#sho) | [令和7年度公表PDF](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2601-s-kyouyou.pdf) の3問に県の正答表示あり。公表年を試験年度と同一視せず、例題として扱う。[県の著作権規定](https://www.pref.chiba.lg.jp/homepage/about-site/link.html) は法令で認められる場合を除き無断複製・転用を認めていない。個別の公開転載許諾を確認できず、公式閲覧と法令の範囲での端末上の個人学習の候補に留める。[令和6年度公表PDF](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2401-s-kyo.pdf) と [令和5年度公表PDF](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2301-s-kyo.pdf) も各3問の正答表示を確認。公開転載は同じ条件で保留し、個人学習の候補に追加した。[令和7年度公表の初級土木PDF](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2601-s-doboku.pdf) は2問とも各ページに公式正答あり。県の同じ転載条件が適用され、個別許諾を確認できないため、公式閲覧・端末上の個人学習の候補とする。次は同じ初級専門の農業土木・電気・機械を確認する。 |
| 地方・高校卒 | 千葉県 令和7年度公表の初級専門例題 [農業土木](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2601-s-nougyoudoboku.pdf)・[電気](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2601-s-denki.pdf)・[機械](https://www.pref.chiba.lg.jp/jinji/ninyou/documents/2601-s-kikai.pdf) | 3資料とも各2ページ・各2問。各ページに県の正答あり。電気と機械の1ページ目は、条件・選択肢・正答が同じ音波の設問で、6件中1件が重複。県の著作権規定により個別許諾を確認できないため、全件を公式閲覧と法令の範囲での端末上の個人学習の候補とする。次は[公式掲載ページ](https://www.pref.chiba.lg.jp/jinji/ninyou/kakomondai.html#sho)で旧年度の初級専門例題と同種の重複を確認し、公開利用条件が明示された別自治体も引き続き探す。[県の著作権規定](https://www.pref.chiba.lg.jp/homepage/about-site/link.html) |
| 地方・高校卒 | 千葉県 旧年度の初級専門例題（[公式一覧](https://www.pref.chiba.lg.jp/jinji/ninyou/kakomondai.html#sho)） | 令和5・6年度公表分の農業土木・土木・電気・機械、計8PDF・16ページを取得。目視照合で、年度・区分をまたぐ重複を確認（ヤング率、平方根の計算、交流回路の電力、はりの支点反力、土のせん断強さ、約数のフローチャート）。令和7年度公表分とも重複がある。公開転載の個別許諾は確認できないため、原本は公式一覧からの閲覧・法令の範囲での個人学習の候補に留める。[県の著作権規定](https://www.pref.chiba.lg.jp/homepage/about-site/link.html)。次回は地方の高卒程度で公開利用条件の明示された別自治体を優先する。 |
| 地方・高校卒 | [札幌市 高校の部・教養試験の例題](https://www.city.sapporo.jp/s343/8384.html) | [一般事務・学校事務・消防吏員](https://www.city.sapporo.jp/documents/8384/32-1_k_jimu-gakuji-ff_2025.pdf)と[一般技術](https://www.city.sapporo.jp/documents/8384/32-2_k_gijyutu_2025.pdf)は各3問で、各ページに市の正答を確認。例題1は両資料で本文・選択肢・正答が一致し、2資料内で重複を除くと5問。試験問題例の掲載ページに転載禁止が明記されているため、問題・選択肢・図表の収録は見送り、公式閲覧と法令の範囲での端末上の個人学習の候補とする。[市の著作権規定](https://www.city.sapporo.jp/s014/4286.html)。次回は宮城県・岡山県の高校卒程度の例題について、正答と個別の利用条件を確認する。 |
| SCOA（別枠） | [日本経営協会総合研究所 SCOA-A](https://www.noma.co.jp/service/assessment/scoa-a/index.html) | 提供元の試験情報を確認。自治体の採用案内にSCOAが記載されていても、第三者が作った問題の公開転載を許す根拠にはしません。利用可能な公式例題と条件を別途確認するまで、公開問題数に含めません。 |

## 公開転載できない資料で学ぶ

公式サイトで閲覧できる資料は、まず公式ページで利用します。配布元の条件が個人学習目的の取得・利用を許す場合は、手元のPDFを「教材を追加」から選択できます。この機能は端末上で読み取って表示し、学習用PDFを公開カタログやリポジトリへ送信しません。私的使用に該当するかは、取得方法と利用範囲に応じて確認します。[著作権法第30条](https://laws.e-gov.go.jp/law/345AC0000000048#Mp-At_30)
