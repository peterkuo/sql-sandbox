'use strict';

// 50 progressive SQL practice challenges (5 stages x 10) across E-commerce & Campus databases.
// Every solution is programmatically verified against sql-engine.js and datasets.js.
(function (root) {
  const STAGES = [
    { id: 1, title: { en: 'Basics & Filtering', 'zh-TW': '基礎查詢與篩選' }, short: { en: 'Basics', 'zh-TW': '基礎' } },
    { id: 2, title: { en: 'Aggregation & Grouping', 'zh-TW': '彙總統計與分組' }, short: { en: 'Group', 'zh-TW': '彙總' } },
    { id: 3, title: { en: 'Multi-Table JOINs', 'zh-TW': '多表關聯 JOIN' }, short: { en: 'JOIN', 'zh-TW': '關聯' } },
    { id: 4, title: { en: 'Subqueries, Sets & DML', 'zh-TW': '子查詢、集合與異動' }, short: { en: 'Subquery', 'zh-TW': '子查詢' } },
    { id: 5, title: { en: 'CTEs & Window Functions', 'zh-TW': 'CTE 與視窗函數' }, short: { en: 'Window', 'zh-TW': '視窗' } }
  ];

  const CHALLENGES = [
    // === Stage 1: Basics & Filtering (1-10) ===
    {
      id: 1, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['SELECT'],
      title: { en: 'List all customers', 'zh-TW': '查詢所有顧客名稱與城市' },
      prompt: {
        en: 'Return the name and city of every customer in the customers table.',
        'zh-TW': '從 customers 資料表列出每位顧客的 name 與 city。'
      },
      hint: {
        en: 'Use SELECT name, city FROM customers;',
        'zh-TW': '使用 SELECT name, city FROM customers;'
      },
      starter: 'SELECT name, city\nFROM customers;',
      solution: 'SELECT name, city FROM customers;'
    },
    {
      id: 2, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['WHERE'],
      title: { en: 'Gold tier customers', 'zh-TW': '篩選 Gold 等級顧客' },
      prompt: {
        en: 'Show id, name, and city for customers whose tier is gold.',
        'zh-TW': '列出 tier 為 gold 的顧客 id、name 與 city。'
      },
      hint: {
        en: "Text values need single quotes: WHERE tier = 'gold'.",
        'zh-TW': "文字條件需加單引號：WHERE tier = 'gold'。"
      },
      starter: 'SELECT id, name, city\nFROM customers\nWHERE ;',
      solution: "SELECT id, name, city FROM customers WHERE tier = 'gold';"
    },
    {
      id: 3, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['DISTINCT', 'ORDER BY'],
      title: { en: 'Unique customer cities', 'zh-TW': '列出不重複的城市' },
      prompt: {
        en: 'List every distinct city from customers in alphabetical order.',
        'zh-TW': '列出 customers 中不重複的 city，並依字母順序由小到大排列。'
      },
      hint: {
        en: 'Combine SELECT DISTINCT city with ORDER BY city ASC.',
        'zh-TW': '搭配 SELECT DISTINCT city 與 ORDER BY city ASC。'
      },
      starter: 'SELECT ',
      solution: 'SELECT DISTINCT city FROM customers ORDER BY city ASC;',
      checkOrder: true
    },
    {
      id: 4, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['BETWEEN', 'AND'],
      title: { en: 'Mid-range active products', 'zh-TW': '中價位上架商品' },
      prompt: {
        en: 'Find name and price of active products (active = 1) priced between 800 and 2000 inclusive, ordered by price ascending.',
        'zh-TW': '找出已上架（active = 1）且價格介於 800 到 2000（含邊界）的商品 name 與 price，依價格由低到高排序。'
      },
      hint: {
        en: 'Use price BETWEEN 800 AND 2000 AND active = 1.',
        'zh-TW': '使用 WHERE active = 1 AND price BETWEEN 800 AND 2000。'
      },
      starter: 'SELECT name, price\nFROM products\nWHERE ',
      solution: 'SELECT name, price FROM products WHERE active = 1 AND price BETWEEN 800 AND 2000 ORDER BY price ASC;',
      checkOrder: true
    },
    {
      id: 5, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['IN', 'OR'],
      title: { en: 'Orders in Taipei or Tainan', 'zh-TW': '特定城市的顧客' },
      prompt: {
        en: 'Return name and city of customers located in Taipei, Tainan, or Hsinchu.',
        'zh-TW': '列出居住在 Taipei、Tainan 或 Hsinchu 的顧客 name 與 city。'
      },
      hint: {
        en: "Use WHERE city IN ('Taipei', 'Tainan', 'Hsinchu').",
        'zh-TW': "使用 WHERE city IN ('Taipei', 'Tainan', 'Hsinchu')。"
      },
      starter: '',
      solution: "SELECT name, city FROM customers WHERE city IN ('Taipei', 'Tainan', 'Hsinchu');"
    },
    {
      id: 6, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['LIKE'],
      title: { en: 'Search desk or stand products', 'zh-TW': '搜尋含 Stand 的商品' },
      prompt: {
        en: 'Find id and name of products whose name contains "Stand" (case-insensitive).',
        'zh-TW': '找出名稱包含 "Stand"（不分大小寫）的商品 id 與 name。'
      },
      hint: {
        en: "Use LIKE with wildcards: WHERE name LIKE '%Stand%'.",
        'zh-TW': "使用 LIKE 萬用字元：WHERE name LIKE '%Stand%'。"
      },
      starter: '',
      solution: "SELECT id, name FROM products WHERE name LIKE '%Stand%';"
    },
    {
      id: 7, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['IS NULL'],
      title: { en: 'Orders without a coupon', 'zh-TW': '未使用折扣碼的訂單' },
      prompt: {
        en: 'Return id and order_date of completed orders that have no coupon_code (NULL).',
        'zh-TW': '找出狀態為 completed 且未使用折扣碼（coupon_code 為 NULL）的訂單 id 與 order_date。'
      },
      hint: {
        en: 'Always test missing values with IS NULL, never = NULL.',
        'zh-TW': '空值判斷必須用 IS NULL，不可寫成 = NULL。'
      },
      starter: '',
      solution: "SELECT id, order_date FROM orders WHERE status = 'completed' AND coupon_code IS NULL;"
    },
    {
      id: 8, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['ORDER BY', 'LIMIT'],
      title: { en: 'Top 5 priciest products', 'zh-TW': '價格最高的前 5 件商品' },
      prompt: {
        en: 'Show name and price of the 5 most expensive products, from highest to lowest.',
        'zh-TW': '依價格由高到低列出最貴的前 5 件商品 name 與 price。'
      },
      hint: {
        en: 'Sort with ORDER BY price DESC and add LIMIT 5.',
        'zh-TW': '加上 ORDER BY price DESC LIMIT 5。'
      },
      starter: '',
      solution: 'SELECT name, price FROM products ORDER BY price DESC LIMIT 5;',
      checkOrder: true
    },
    {
      id: 9, stage: 1, db: 'ecommerce', diff: 'easy', tags: ['LIMIT', 'OFFSET'],
      title: { en: 'Page 2 of customers', 'zh-TW': '分頁查詢第 2 頁顧客' },
      prompt: {
        en: 'Ordered by signup_date ascending, skip the first 4 customers and return the next 4 (id, name, signup_date).',
        'zh-TW': '依 signup_date 由早到晚排序，跳過前 4 位顧客，取出接下來的 4 位（id, name, signup_date）。'
      },
      hint: {
        en: 'Use LIMIT 4 OFFSET 4 after ORDER BY signup_date ASC.',
        'zh-TW': '在 ORDER BY signup_date ASC 後使用 LIMIT 4 OFFSET 4。'
      },
      starter: '',
      solution: 'SELECT id, name, signup_date FROM customers ORDER BY signup_date ASC LIMIT 4 OFFSET 4;',
      checkOrder: true
    },
    {
      id: 10, stage: 1, db: 'campus', diff: 'easy', tags: ['WHERE', 'AS'],
      title: { en: 'High-credit courses alias', 'zh-TW': '高學分課程與欄位別名' },
      prompt: {
        en: 'From courses, return code and title as course_name for courses with credits >= 3 and capacity >= 45, sorted by capacity descending.',
        'zh-TW': '從 courses 找出 credits >= 3 且 capacity >= 45 的課程，回傳 code 與 title（別名 course_name），依 capacity 由大到小排序。'
      },
      hint: {
        en: 'Use title AS course_name and combine conditions with AND.',
        'zh-TW': '使用 title AS course_name，並以 AND 連接兩個篩選條件。'
      },
      starter: '',
      solution: 'SELECT code, title AS course_name FROM courses WHERE credits >= 3 AND capacity >= 45 ORDER BY capacity DESC;',
      checkOrder: true, checkColNames: true
    },

    // === Stage 2: Aggregation & Grouping (11-20) ===
    {
      id: 11, stage: 2, db: 'ecommerce', diff: 'easy', tags: ['COUNT'],
      title: { en: 'Count completed orders', 'zh-TW': '計算已完成訂單數' },
      prompt: {
        en: 'Return the total number of orders whose status is completed, aliased as completed_count.',
        'zh-TW': '計算 status 為 completed 的訂單總筆數，欄位命名為 completed_count。'
      },
      hint: {
        en: "Use SELECT COUNT(*) AS completed_count FROM orders WHERE status = 'completed';",
        'zh-TW': "使用 SELECT COUNT(*) AS completed_count FROM orders WHERE status = 'completed';"
      },
      starter: '',
      solution: "SELECT COUNT(*) AS completed_count FROM orders WHERE status = 'completed';",
      checkColNames: true
    },
    {
      id: 12, stage: 2, db: 'campus', diff: 'easy', tags: ['COUNT', 'NULL'],
      title: { en: 'COUNT(*) vs COUNT(score)', 'zh-TW': '區分總選課數與已給分筆數' },
      prompt: {
        en: 'In enrollments, return total_rows and graded_rows (non-NULL score count).',
        'zh-TW': '統計 enrollments 的總筆數（total_rows）與已有成績的筆數（graded_rows，不含 NULL）。'
      },
      hint: {
        en: 'COUNT(*) counts all rows; COUNT(score) skips NULL values.',
        'zh-TW': 'COUNT(*) 會算入 NULL，COUNT(score) 則會忽略 NULL。'
      },
      starter: '',
      solution: 'SELECT COUNT(*) AS total_rows, COUNT(score) AS graded_rows FROM enrollments;',
      checkColNames: true
    },
    {
      id: 13, stage: 2, db: 'ecommerce', diff: 'easy', tags: ['COUNT DISTINCT'],
      title: { en: 'Unique coupons used', 'zh-TW': '統計使用過的折扣碼種類數' },
      prompt: {
        en: 'Count how many distinct non-NULL coupon_code values appear in orders, aliased as unique_coupons.',
        'zh-TW': '計算 orders 中不重複且非 NULL 的 coupon_code 共有幾種，別名 unique_coupons。'
      },
      hint: {
        en: 'Use COUNT(DISTINCT coupon_code).',
        'zh-TW': '使用 COUNT(DISTINCT coupon_code)。'
      },
      starter: '',
      solution: 'SELECT COUNT(DISTINCT coupon_code) AS unique_coupons FROM orders;',
      checkColNames: true
    },
    {
      id: 14, stage: 2, db: 'ecommerce', diff: 'easy', tags: ['SUM', 'AVG', 'MIN', 'MAX'],
      title: { en: 'Product inventory summary', 'zh-TW': '商品價格與庫存總覽' },
      prompt: {
        en: 'For active products, return min_price, max_price, avg_price (rounded to 1 decimal), and total_stock.',
        'zh-TW': '針對上架商品（active = 1），回傳最低價 min_price、最高價 max_price、平均價 avg_price（四捨五入至小數第 1 位）與總庫存 total_stock。'
      },
      hint: {
        en: 'Use MIN(price), MAX(price), ROUND(AVG(price), 1), SUM(stock).',
        'zh-TW': '使用 MIN(price)、MAX(price)、ROUND(AVG(price), 1)、SUM(stock)。'
      },
      starter: '',
      solution: 'SELECT MIN(price) AS min_price, MAX(price) AS max_price, ROUND(AVG(price), 1) AS avg_price, SUM(stock) AS total_stock FROM products WHERE active = 1;',
      checkColNames: true
    },
    {
      id: 15, stage: 2, db: 'ecommerce', diff: 'easy', tags: ['GROUP BY'],
      title: { en: 'Customers per city', 'zh-TW': '各城市顧客人數' },
      prompt: {
        en: 'Count how many customers live in each city. Return city and customer_count, ordered by customer_count DESC, then city ASC.',
        'zh-TW': '統計每個 city 的顧客人數（customer_count），先依人數由多到少、再依 city 字母排序。'
      },
      hint: {
        en: 'GROUP BY city and sort with ORDER BY customer_count DESC, city ASC.',
        'zh-TW': '以 GROUP BY city 分組，並用 ORDER BY customer_count DESC, city ASC。'
      },
      starter: '',
      solution: 'SELECT city, COUNT(*) AS customer_count FROM customers GROUP BY city ORDER BY customer_count DESC, city ASC;',
      checkOrder: true
    },
    {
      id: 16, stage: 2, db: 'ecommerce', diff: 'medium', tags: ['GROUP BY', 'HAVING'],
      title: { en: 'Popular order statuses', 'zh-TW': '篩選筆數大於 1 的訂單狀態' },
      prompt: {
        en: 'Group orders by status and keep only statuses with at least 2 orders. Return status and order_count, sorted by order_count DESC.',
        'zh-TW': '依 orders.status 分組，只保留至少有 2 筆訂單的狀態，回傳 status 與 order_count，依數量由多到少排序。'
      },
      hint: {
        en: 'Filter grouped results with HAVING COUNT(*) >= 2.',
        'zh-TW': '分組後的條件必須寫在 HAVING COUNT(*) >= 2。'
      },
      starter: '',
      solution: 'SELECT status, COUNT(*) AS order_count FROM orders GROUP BY status HAVING COUNT(*) >= 2 ORDER BY order_count DESC;',
      checkOrder: true
    },
    {
      id: 17, stage: 2, db: 'ecommerce', diff: 'medium', tags: ['GROUP BY', 'SUM'],
      title: { en: 'Order subtotals over 4000', 'zh-TW': '金額超過 4000 的訂單' },
      prompt: {
        en: 'From order_items, find order_id and total_amount (SUM(quantity * unit_price)) for orders whose total exceeds 4000, sorted by total_amount DESC.',
        'zh-TW': '從 order_items 找出總金額（SUM(quantity * unit_price)）大於 4000 的訂單 order_id 與 total_amount，依金額由高到低排序。'
      },
      hint: {
        en: 'Use HAVING SUM(quantity * unit_price) > 4000.',
        'zh-TW': '使用 HAVING SUM(quantity * unit_price) > 4000。'
      },
      starter: '',
      solution: 'SELECT order_id, SUM(quantity * unit_price) AS total_amount FROM order_items GROUP BY order_id HAVING SUM(quantity * unit_price) > 4000 ORDER BY total_amount DESC;',
      checkOrder: true
    },
    {
      id: 18, stage: 2, db: 'ecommerce', diff: 'medium', tags: ['CASE', 'GROUP BY'],
      title: { en: 'Price band breakdown', 'zh-TW': '商品價格區間統計' },
      prompt: {
        en: 'Classify products into "budget" (< 1000), "mid" (1000..2500), and "premium" (> 2500) as price_band. Return price_band and count (product_count).',
        'zh-TW': '使用 CASE WHEN 將商品分為 budget（< 1000）、mid（1000~2500）、premium（> 2500）三個 price_band，統計各區間商品數 product_count。'
      },
      hint: {
        en: 'Write a CASE WHEN ... END expression in SELECT and GROUP BY price_band.',
        'zh-TW': '在 SELECT 寫入 CASE WHEN ... END AS price_band，再用 GROUP BY price_band。'
      },
      starter: '',
      solution: "SELECT CASE WHEN price < 1000 THEN 'budget' WHEN price <= 2500 THEN 'mid' ELSE 'premium' END AS price_band, COUNT(*) AS product_count FROM products GROUP BY price_band;"
    },
    {
      id: 19, stage: 2, db: 'campus', diff: 'medium', tags: ['CASE', 'SUM'],
      title: { en: 'Conditional grade counts', 'zh-TW': '條件彙總：及格／不及格／待評分' },
      prompt: {
        en: 'In a single row from enrollments, return passed (score >= 70), below_70 (score < 70), and pending (score IS NULL).',
        'zh-TW': '用單一查詢從 enrollments 回傳及格人數 passed（score >= 70）、未滿 70 分人數 below_70（score < 70）與待評分人數 pending（score IS NULL）。'
      },
      hint: {
        en: 'Use SUM(CASE WHEN ... THEN 1 ELSE 0 END) for each bucket.',
        'zh-TW': '每個欄位使用 SUM(CASE WHEN 條件 THEN 1 ELSE 0 END)。'
      },
      starter: '',
      solution: 'SELECT SUM(CASE WHEN score >= 70 THEN 1 ELSE 0 END) AS passed, SUM(CASE WHEN score < 70 THEN 1 ELSE 0 END) AS below_70, SUM(CASE WHEN score IS NULL THEN 1 ELSE 0 END) AS pending FROM enrollments;',
      checkColNames: true
    },
    {
      id: 20, stage: 2, db: 'ecommerce', diff: 'medium', tags: ['STRFTIME', 'GROUP BY'],
      title: { en: 'Monthly order volume', 'zh-TW': '每月訂單量趨勢' },
      prompt: {
        en: "Extract the year-month (YYYY-MM) from orders.order_date as month, and count orders per month (order_count) sorted chronologically.",
        'zh-TW': '從 orders.order_date 擷取年月（YYYY-MM，別名 month），統計每月訂單數（order_count）並依月份由早到晚排序。'
      },
      hint: {
        en: "Use SUBSTR(order_date, 1, 7) or STRFTIME('%Y-%m', order_date).",
        'zh-TW': "可用 SUBSTR(order_date, 1, 7) 或 STRFTIME('%Y-%m', order_date)。"
      },
      starter: '',
      solution: 'SELECT SUBSTR(order_date, 1, 7) AS month, COUNT(*) AS order_count FROM orders GROUP BY month ORDER BY month ASC;',
      checkOrder: true
    },

    // === Stage 3: Multi-Table JOINs (21-30) ===
    {
      id: 21, stage: 3, db: 'ecommerce', diff: 'easy', tags: ['INNER JOIN'],
      title: { en: 'Products with category name', 'zh-TW': '商品與對應分類名稱' },
      prompt: {
        en: 'List product name (as product), category name (as category), and price for all active products, sorted by category ASC then price DESC.',
        'zh-TW': '關聯 products 與 categories，列出已上架商品的 product（商品名）、category（分類名）與 price，先依分類升冪、再依價格降冪排序。'
      },
      hint: {
        en: 'Join products p JOIN categories c ON p.category_id = c.id.',
        'zh-TW': '使用 products p JOIN categories c ON p.category_id = c.id。'
      },
      starter: '',
      solution: 'SELECT p.name AS product, c.name AS category, p.price FROM products p JOIN categories c ON p.category_id = c.id WHERE p.active = 1 ORDER BY category ASC, p.price DESC;',
      checkOrder: true
    },
    {
      id: 22, stage: 3, db: 'ecommerce', diff: 'medium', tags: ['LEFT JOIN'],
      title: { en: 'Order count for every customer', 'zh-TW': '每位顧客的訂單數（含 0 筆）' },
      prompt: {
        en: 'Return every customer name and their order count (order_count), including customers with zero orders. Sort by order_count DESC, name ASC.',
        'zh-TW': '列出每位顧客的 name 與訂單數（order_count），包含尚未下單的顧客（顯示 0）。先依訂單數降冪、再依 name 升冪排序。'
      },
      hint: {
        en: 'Use LEFT JOIN orders o ON c.id = o.customer_id and COUNT(o.id) — not COUNT(*).',
        'zh-TW': '使用 LEFT JOIN 並搭配 COUNT(o.id)，才不會把沒有訂單的人算成 1。'
      },
      starter: '',
      solution: 'SELECT c.name, COUNT(o.id) AS order_count FROM customers c LEFT JOIN orders o ON c.id = o.customer_id GROUP BY c.id, c.name ORDER BY order_count DESC, c.name ASC;',
      checkOrder: true
    },
    {
      id: 23, stage: 3, db: 'ecommerce', diff: 'medium', tags: ['LEFT JOIN', 'IS NULL'],
      title: { en: 'Customers who never ordered', 'zh-TW': '找出從未下單的顧客' },
      prompt: {
        en: 'Find id and name of customers who have no rows in the orders table.',
        'zh-TW': '使用反關聯（Anti-join）找出在 orders 表完全沒有訂單紀錄的顧客 id 與 name。'
      },
      hint: {
        en: 'LEFT JOIN orders o ON c.id = o.customer_id WHERE o.id IS NULL.',
        'zh-TW': 'LEFT JOIN orders o ON c.id = o.customer_id 再加上 WHERE o.id IS NULL。'
      },
      starter: '',
      solution: 'SELECT c.id, c.name FROM customers c LEFT JOIN orders o ON c.id = o.customer_id WHERE o.id IS NULL;'
    },
    {
      id: 24, stage: 3, db: 'ecommerce', diff: 'medium', tags: ['LEFT JOIN', 'IS NULL'],
      title: { en: 'Unsold products', 'zh-TW': '從未被購買過的商品' },
      prompt: {
        en: 'List id, name, and stock of products that never appear in order_items.',
        'zh-TW': '找出從未出現在 order_items 的商品 id、name 與 stock。'
      },
      hint: {
        en: 'LEFT JOIN order_items oi ON p.id = oi.product_id WHERE oi.id IS NULL.',
        'zh-TW': 'LEFT JOIN order_items oi ON p.id = oi.product_id WHERE oi.id IS NULL。'
      },
      starter: '',
      solution: 'SELECT p.id, p.name, p.stock FROM products p LEFT JOIN order_items oi ON p.id = oi.product_id WHERE oi.id IS NULL;'
    },
    {
      id: 25, stage: 3, db: 'ecommerce', diff: 'medium', tags: ['JOIN', 'GROUP BY'],
      title: { en: 'Revenue by category', 'zh-TW': '各商品分類的已完成營收' },
      prompt: {
        en: 'Calculate total completed-order revenue (ROUND(SUM(oi.quantity * oi.unit_price), 0) AS revenue) per category name, sorted by revenue DESC.',
        'zh-TW': '計算已完成訂單（completed）中各分類的總營收（revenue，取整數），依營收由高到低排序。'
      },
      hint: {
        en: 'Join orders -> order_items -> products -> categories and filter status = \'completed\'.',
        'zh-TW': '串聯 orders、order_items、products 與 categories，篩選 status = \'completed\'。'
      },
      starter: '',
      solution: "SELECT c.name AS category, ROUND(SUM(oi.quantity * oi.unit_price), 0) AS revenue FROM categories c JOIN products p ON c.id = p.category_id JOIN order_items oi ON p.id = oi.product_id JOIN orders o ON oi.order_id = o.id WHERE o.status = 'completed' GROUP BY c.id, c.name ORDER BY revenue DESC;",
      checkOrder: true
    },
    {
      id: 26, stage: 3, db: 'ecommerce', diff: 'medium', tags: ['SELF JOIN'],
      title: { en: 'Customer referrals (Self JOIN)', 'zh-TW': '顧客推薦關係（自關聯）' },
      prompt: {
        en: 'For customers who were referred by someone, return customer name (customer) and referrer name (referrer), ordered by customer ASC.',
        'zh-TW': '列出有推薦人的顧客，回傳顧客姓名（customer）與推薦人姓名（referrer），依 customer 字母排序。'
      },
      hint: {
        en: 'Join customers c with customers r ON c.referred_by = r.id.',
        'zh-TW': '將 customers 自關聯兩次：customers c JOIN customers r ON c.referred_by = r.id。'
      },
      starter: '',
      solution: 'SELECT c.name AS customer, r.name AS referrer FROM customers c JOIN customers r ON c.referred_by = r.id ORDER BY customer ASC;',
      checkOrder: true
    },
    {
      id: 27, stage: 3, db: 'ecommerce', diff: 'medium', tags: ['SELF JOIN', 'COALESCE'],
      title: { en: 'Category parent tree', 'zh-TW': '分類階層對照表' },
      prompt: {
        en: "List every category name as category and its parent category name as parent (use 'Top-level' when parent_id is NULL).",
        'zh-TW': "列出每個分類名稱（category）與其上層分類名稱（parent）；頂層分類沒有上層時顯示 'Top-level'。"
      },
      hint: {
        en: "Use LEFT JOIN categories p ON c.parent_id = p.id and COALESCE(p.name, 'Top-level').",
        'zh-TW': "用 LEFT JOIN 自己，並以 COALESCE(p.name, 'Top-level') 處理 NULL。"
      },
      starter: '',
      solution: "SELECT c.name AS category, COALESCE(p.name, 'Top-level') AS parent FROM categories c LEFT JOIN categories p ON c.parent_id = p.id;"
    },
    {
      id: 28, stage: 3, db: 'campus', diff: 'medium', tags: ['JOIN', 'GROUP BY'],
      title: { en: 'Department average grades', 'zh-TW': '各系所學生平均成績' },
      prompt: {
        en: 'Return department name as department, distinct student count as student_count, and average score rounded to 1 decimal as avg_score (only graded enrollments), ordered by avg_score DESC.',
        'zh-TW': '列出各系所名稱（department）、不重複學生數（student_count）與平均分數（avg_score，小數 1 位，僅計已評分課程），依 avg_score 由高到低排序。'
      },
      hint: {
        en: 'Join departments, students, and enrollments; filter e.score IS NOT NULL.',
        'zh-TW': '串聯 departments、students、enrollments，並加上 WHERE e.score IS NOT NULL。'
      },
      starter: '',
      solution: 'SELECT d.name AS department, COUNT(DISTINCT s.id) AS student_count, ROUND(AVG(e.score), 1) AS avg_score FROM departments d JOIN students s ON d.id = s.department_id JOIN enrollments e ON s.id = e.student_id WHERE e.score IS NOT NULL GROUP BY d.id, d.name ORDER BY avg_score DESC;',
      checkOrder: true
    },
    {
      id: 29, stage: 3, db: 'campus', diff: 'medium', tags: ['JOIN', 'HAVING'],
      title: { en: 'Advisors with multiple students', 'zh-TW': '指導至少 2 位學生的老師' },
      prompt: {
        en: 'Find instructor name (advisor) and advised student count (advisees) for advisors guiding 2 or more students, sorted by advisees DESC, advisor ASC.',
        'zh-TW': '找出指導 2 位（含）以上學生的指導教授姓名（advisor）與人數（advisees），先依人數降冪、再依姓名升冪排序。'
      },
      hint: {
        en: 'Join instructors i with students s ON i.id = s.advisor_id, then HAVING COUNT(s.id) >= 2.',
        'zh-TW': '關聯 instructors 與 students（advisor_id），再使用 HAVING COUNT(s.id) >= 2。'
      },
      starter: '',
      solution: 'SELECT i.name AS advisor, COUNT(s.id) AS advisees FROM instructors i JOIN students s ON i.id = s.advisor_id GROUP BY i.id, i.name HAVING COUNT(s.id) >= 2 ORDER BY advisees DESC, advisor ASC;',
      checkOrder: true
    },
    {
      id: 30, stage: 3, db: 'campus', diff: 'medium', tags: ['JOIN', 'CROSS-DEPT'],
      title: { en: 'Cross-department enrollments', 'zh-TW': '跨系修課紀錄' },
      prompt: {
        en: 'Find student name (student) and course code (code) where a student enrolled in a course offered by a different department (s.department_id != c.department_id).',
        'zh-TW': '找出修習「外系課程」（學生系所與課程開課系所不同）的學生姓名（student）與課程代碼（code）。'
      },
      hint: {
        en: 'Join students, enrollments, and courses, then compare s.department_id != c.department_id.',
        'zh-TW': '關聯 students、enrollments 與 courses，條件設為 s.department_id != c.department_id。'
      },
      starter: '',
      solution: 'SELECT s.name AS student, c.code FROM students s JOIN enrollments e ON s.id = e.student_id JOIN courses c ON e.course_id = c.id WHERE s.department_id != c.department_id;'
    },

    // === Stage 4: Subqueries, Set Ops & DML (31-40) ===
    {
      id: 31, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['SUBQUERY'],
      title: { en: 'Products above average price', 'zh-TW': '價格高於全店均價的商品' },
      prompt: {
        en: 'Return name and price of products priced strictly higher than the average price of all products, sorted by price DESC.',
        'zh-TW': '找出價格高於全店所有商品平均價的商品 name 與 price，依價格由高到低排序。'
      },
      hint: {
        en: 'Use WHERE price > (SELECT AVG(price) FROM products).',
        'zh-TW': '使用純量子查詢：WHERE price > (SELECT AVG(price) FROM products)。'
      },
      starter: '',
      solution: 'SELECT name, price FROM products WHERE price > (SELECT AVG(price) FROM products) ORDER BY price DESC;',
      checkOrder: true
    },
    {
      id: 32, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['IN', 'SUBQUERY'],
      title: { en: 'Customers who bought Studio Headphones', 'zh-TW': '買過 Studio Headphones 的顧客' },
      prompt: {
        en: "List the distinct names of customers who have a completed order containing 'Studio Headphones'.",
        'zh-TW': "找出曾於已完成訂單（completed）中購買過 'Studio Headphones' 的顧客 name（不重複）。"
      },
      hint: {
        en: 'Use WHERE id IN (SELECT o.customer_id FROM orders o JOIN order_items oi ...).',
        'zh-TW': '可利用 IN 子查詢找出含該商品的已完成訂單 customer_id。'
      },
      starter: '',
      solution: "SELECT name FROM customers WHERE id IN (SELECT o.customer_id FROM orders o JOIN order_items oi ON o.id = oi.order_id JOIN products p ON oi.product_id = p.id WHERE o.status = 'completed' AND p.name = 'Studio Headphones');"
    },
    {
      id: 33, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['NOT EXISTS'],
      title: { en: 'Customers with no completed orders', 'zh-TW': '無任何已完成訂單的顧客（NOT EXISTS）' },
      prompt: {
        en: "Use NOT EXISTS to return id and name of customers who have zero orders with status = 'completed'.",
        'zh-TW': "使用 NOT EXISTS 找出完全沒有任何已完成（completed）訂單的顧客 id 與 name。"
      },
      hint: {
        en: "Check NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = 'completed').",
        'zh-TW': "在子查詢關聯外層顧客：WHERE o.customer_id = c.id AND o.status = 'completed'。"
      },
      starter: '',
      solution: "SELECT c.id, c.name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id AND o.status = 'completed');"
    },
    {
      id: 34, stage: 4, db: 'campus', diff: 'hard', tags: ['CORRELATED'],
      title: { en: 'Above-average score in each course', 'zh-TW': '高於該科平均分的選課紀錄（相關子查詢）' },
      prompt: {
        en: 'Return student_id, course_id, and score for graded enrollments whose score is strictly above the average score of that same course.',
        'zh-TW': '使用相關子查詢，找出成績高於「同一門課平均分」的修課紀錄 student_id、course_id 與 score。'
      },
      hint: {
        en: 'Correlate the inner AVG(e2.score) with WHERE e2.course_id = e.course_id.',
        'zh-TW': '子查詢內層加上 WHERE e2.course_id = e.course_id 即可計算同科平均。'
      },
      starter: '',
      solution: 'SELECT e.student_id, e.course_id, e.score FROM enrollments e WHERE e.score IS NOT NULL AND e.score > (SELECT AVG(e2.score) FROM enrollments e2 WHERE e2.course_id = e.course_id AND e2.score IS NOT NULL);'
    },
    {
      id: 35, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['DERIVED TABLE'],
      title: { en: 'Average completed order value', 'zh-TW': '已完成訂單的平均客單價' },
      prompt: {
        en: 'First compute each completed order total in a subquery, then return the overall average order value rounded to 1 decimal as avg_order_value.',
        'zh-TW': '先在子查詢算出每張已完成訂單的總額，再於外層求平均客單價（avg_order_value，四捨五入至小數 1 位）。'
      },
      hint: {
        en: 'Use FROM (SELECT o.id, SUM(...) AS total FROM ... GROUP BY o.id) t.',
        'zh-TW': '在 FROM 放置衍生資料表子查詢計算每單總額，外層再呼叫 ROUND(AVG(total), 1)。'
      },
      starter: '',
      solution: "SELECT ROUND(AVG(t.total), 1) AS avg_order_value FROM (SELECT o.id, SUM(oi.quantity * oi.unit_price) AS total FROM orders o JOIN order_items oi ON o.id = oi.order_id WHERE o.status = 'completed' GROUP BY o.id) t;",
      checkColNames: true
    },
    {
      id: 36, stage: 4, db: 'campus', diff: 'medium', tags: ['UNION'],
      title: { en: 'Combined directory with UNION', 'zh-TW': '合併師生名單（UNION）' },
      prompt: {
        en: "Create one list of all instructors and students with columns name and role ('instructor' or 'student'), sorted by role ASC, name ASC.",
        'zh-TW': "用 UNION 合併教師與學生名單，欄位為 name 與 role（'instructor' 或 'student'），依 role、name 升冪排序。"
      },
      hint: {
        en: "SELECT name, 'instructor' AS role FROM instructors UNION ALL SELECT name, 'student' AS role FROM students ...",
        'zh-TW': "兩段 SELECT 的欄位數必須一致，並於最後加上 ORDER BY role, name。"
      },
      starter: '',
      solution: "SELECT name, 'instructor' AS role FROM instructors UNION SELECT name, 'student' AS role FROM students ORDER BY role ASC, name ASC;",
      checkOrder: true
    },
    {
      id: 37, stage: 4, db: 'campus', diff: 'medium', tags: ['INTERSECT'],
      title: { en: 'Departments with students & courses', 'zh-TW': '同時有開課且有學生的系所（INTERSECT）' },
      prompt: {
        en: 'Use INTERSECT to return department_id values that appear in both students AND courses.',
        'zh-TW': '使用 INTERSECT 找出同時存在於 students 與 courses 中的 department_id。'
      },
      hint: {
        en: 'SELECT department_id FROM students INTERSECT SELECT department_id FROM courses;',
        'zh-TW': 'SELECT department_id FROM students INTERSECT SELECT department_id FROM courses;'
      },
      starter: '',
      solution: 'SELECT department_id FROM students INTERSECT SELECT department_id FROM courses;'
    },
    {
      id: 38, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['INSERT'],
      title: { en: 'Insert a new product', 'zh-TW': '新增一筆商品（INSERT）' },
      prompt: {
        en: "Insert a new product into products: id = 17, name = 'Glass Tumbler', category_id = 3, price = 420, stock = 30, active = 1.",
        'zh-TW': "在 products 新增一筆商品：id = 17, name = 'Glass Tumbler', category_id = 3, price = 420, stock = 30, active = 1。"
      },
      hint: {
        en: 'Use INSERT INTO products (id, name, category_id, price, stock, active) VALUES (...);',
        'zh-TW': '使用 INSERT INTO products (id, name, category_id, price, stock, active) VALUES (...);'
      },
      starter: 'INSERT INTO products (id, name, category_id, price, stock, active)\nVALUES ();',
      solution: "INSERT INTO products (id, name, category_id, price, stock, active) VALUES (17, 'Glass Tumbler', 3, 420, 30, 1);",
      verifySql: 'SELECT id, name, category_id, price, stock, active FROM products WHERE id = 17;'
    },
    {
      id: 39, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['UPDATE'],
      title: { en: 'Restock and activate Brass Ruler', 'zh-TW': '補貨並重新上架商品（UPDATE）' },
      prompt: {
        en: "Update 'Brass Ruler' in products to set stock = 25 and active = 1.",
        'zh-TW': "將 products 表中的 'Brass Ruler' 更新為 stock = 25 且 active = 1。"
      },
      hint: {
        en: "Use UPDATE products SET stock = 25, active = 1 WHERE name = 'Brass Ruler';",
        'zh-TW': "使用 UPDATE products SET stock = 25, active = 1 WHERE name = 'Brass Ruler';"
      },
      starter: "UPDATE products\nSET \nWHERE name = 'Brass Ruler';",
      solution: "UPDATE products SET stock = 25, active = 1 WHERE name = 'Brass Ruler';",
      verifySql: "SELECT name, stock, active FROM products WHERE name = 'Brass Ruler';"
    },
    {
      id: 40, stage: 4, db: 'ecommerce', diff: 'medium', tags: ['DELETE'],
      title: { en: 'Remove cancelled orders', 'zh-TW': '刪除已取消的訂單（DELETE）' },
      prompt: {
        en: "Delete all rows from orders where status = 'cancelled'.",
        'zh-TW': "從 orders 資料表刪除所有 status = 'cancelled' 的訂單紀錄。"
      },
      hint: {
        en: "Always double-check your WHERE clause before running DELETE FROM orders WHERE status = 'cancelled';",
        'zh-TW': "執行 DELETE 前務必確認 WHERE 條件：DELETE FROM orders WHERE status = 'cancelled';"
      },
      starter: "DELETE FROM orders\nWHERE ;",
      solution: "DELETE FROM orders WHERE status = 'cancelled';",
      verifySql: 'SELECT id, status FROM orders ORDER BY id ASC;',
      checkOrder: true
    },

    // === Stage 5: CTEs & Window Functions (41-50) ===
    {
      id: 41, stage: 5, db: 'ecommerce', diff: 'medium', tags: ['WITH', 'CTE'],
      title: { en: 'High-value customers with CTE', 'zh-TW': '使用 CTE 找出高消費顧客' },
      prompt: {
        en: 'Using a WITH CTE called customer_spend, compute each customer’s completed-order total spend, then return name and spend for customers who spent >= 6000, ordered by spend DESC.',
        'zh-TW': '使用名為 customer_spend 的 CTE 計算每位顧客在已完成訂單的總消費，再篩選出總消費 >= 6000 的顧客 name 與 spend，依金額由高到低排序。'
      },
      hint: {
        en: 'Start with WITH customer_spend AS (SELECT ...) SELECT name, spend FROM customer_spend WHERE spend >= 6000 ...',
        'zh-TW': '以 WITH customer_spend AS (...) 先算出每人消費，外層再篩選 WHERE spend >= 6000。'
      },
      starter: 'WITH customer_spend AS (\n  \n)\nSELECT name, spend\nFROM customer_spend\nWHERE spend >= 6000\nORDER BY spend DESC;',
      solution: "WITH customer_spend AS (SELECT c.name, SUM(oi.quantity * oi.unit_price) AS spend FROM customers c JOIN orders o ON c.id = o.customer_id JOIN order_items oi ON o.id = oi.order_id WHERE o.status = 'completed' GROUP BY c.id, c.name) SELECT name, spend FROM customer_spend WHERE spend >= 6000 ORDER BY spend DESC;",
      checkOrder: true
    },
    {
      id: 42, stage: 5, db: 'ecommerce', diff: 'medium', tags: ['ROW_NUMBER'],
      title: { en: 'Number products by price', 'zh-TW': '依價格替商品編號（ROW_NUMBER）' },
      prompt: {
        en: 'Return name, price, and row_num using ROW_NUMBER() ordered by price DESC, name ASC across all products.',
        'zh-TW': '使用 ROW_NUMBER() 依 price 由高到低、name 升冪替所有商品編號，回傳 name、price 與 row_num。'
      },
      hint: {
        en: 'ROW_NUMBER() OVER (ORDER BY price DESC, name ASC) AS row_num',
        'zh-TW': '使用 ROW_NUMBER() OVER (ORDER BY price DESC, name ASC) AS row_num。'
      },
      starter: '',
      solution: 'SELECT name, price, ROW_NUMBER() OVER (ORDER BY price DESC, name ASC) AS row_num FROM products ORDER BY row_num ASC;',
      checkOrder: true
    },
    {
      id: 43, stage: 5, db: 'campus', diff: 'medium', tags: ['RANK', 'DENSE_RANK'],
      title: { en: 'CS101 ranking with ties', 'zh-TW': '比較 RANK 與 DENSE_RANK' },
      prompt: {
        en: 'For graded enrollments in course CS101 (course_id = 1), return student_id, score, rnk (RANK), and drnk (DENSE_RANK) ordered by score DESC, student_id ASC.',
        'zh-TW': '針對 CS101（course_id = 1）已評分的修課紀錄，回傳 student_id、score、rnk（RANK）與 drnk（DENSE_RANK），依 score 降冪、student_id 升冪排序。'
      },
      hint: {
        en: 'Both RANK() and DENSE_RANK() use OVER (ORDER BY score DESC).',
        'zh-TW': 'RANK() 與 DENSE_RANK() 皆搭配 OVER (ORDER BY score DESC)。'
      },
      starter: '',
      solution: 'SELECT student_id, score, RANK() OVER (ORDER BY score DESC) AS rnk, DENSE_RANK() OVER (ORDER BY score DESC) AS drnk FROM enrollments WHERE course_id = 1 AND score IS NOT NULL ORDER BY score DESC, student_id ASC;',
      checkOrder: true
    },
    {
      id: 44, stage: 5, db: 'ecommerce', diff: 'hard', tags: ['PARTITION BY', 'ROW_NUMBER'],
      title: { en: 'Top 1 priciest product per category', 'zh-TW': '每個分類最貴的商品（分組取前 N）' },
      prompt: {
        en: 'For each category, return category name (category), product name (product), and price of the single most expensive product in that category.',
        'zh-TW': '使用 PARTITION BY 找出每個分類中最貴的 1 件商品，回傳 category、product 與 price。'
      },
      hint: {
        en: 'Rank products inside each category using ROW_NUMBER() OVER (PARTITION BY p.category_id ORDER BY p.price DESC), then filter rn = 1.',
        'zh-TW': '在 CTE 中以 ROW_NUMBER() OVER (PARTITION BY p.category_id ORDER BY p.price DESC) 編號，外層篩選 rn = 1。'
      },
      starter: '',
      solution: 'WITH ranked AS (SELECT c.name AS category, p.name AS product, p.price, ROW_NUMBER() OVER (PARTITION BY p.category_id ORDER BY p.price DESC, p.id ASC) AS rn FROM products p JOIN categories c ON p.category_id = c.id) SELECT category, product, price FROM ranked WHERE rn = 1 ORDER BY price DESC;',
      checkOrder: true
    },
    {
      id: 45, stage: 5, db: 'ecommerce', diff: 'hard', tags: ['SUM OVER'],
      title: { en: 'Running monthly revenue', 'zh-TW': '每月營收與累計總額' },
      prompt: {
        en: 'Compute completed revenue per month (YYYY-MM) as month, monthly_rev, and running cumulative revenue as cumulative_rev, ordered by month ASC.',
        'zh-TW': '計算已完成訂單的每月營收（month, monthly_rev）以及截至當月的累計營收（cumulative_rev），依月份升冪排序。'
      },
      hint: {
        en: 'Aggregate monthly revenue in a CTE, then use SUM(monthly_rev) OVER (ORDER BY month).',
        'zh-TW': '先用 CTE 算出每月營收，外層加上 SUM(monthly_rev) OVER (ORDER BY month)。'
      },
      starter: '',
      solution: "WITH monthly AS (SELECT SUBSTR(o.order_date, 1, 7) AS month, SUM(oi.quantity * oi.unit_price) AS monthly_rev FROM orders o JOIN order_items oi ON o.id = oi.order_id WHERE o.status = 'completed' GROUP BY month) SELECT month, monthly_rev, SUM(monthly_rev) OVER (ORDER BY month ASC) AS cumulative_rev FROM monthly ORDER BY month ASC;",
      checkOrder: true
    },
    {
      id: 46, stage: 5, db: 'ecommerce', diff: 'hard', tags: ['LAG'],
      title: { en: 'Month-over-month revenue diff', 'zh-TW': '營收月增減金額（LAG）' },
      prompt: {
        en: 'For each month of completed orders, return month, monthly_rev, prev_rev (previous month revenue using LAG), and diff (monthly_rev - prev_rev).',
        'zh-TW': '計算每月已完成訂單營收（month, monthly_rev）、上月營收（prev_rev，以 LAG 取得）與月增減差額（diff = monthly_rev - prev_rev）。'
      },
      hint: {
        en: 'Use LAG(monthly_rev) OVER (ORDER BY month) to fetch the prior month value.',
        'zh-TW': '用 LAG(monthly_rev) OVER (ORDER BY month) 取得前一列月份的營收。'
      },
      starter: '',
      solution: "WITH monthly AS (SELECT SUBSTR(o.order_date, 1, 7) AS month, SUM(oi.quantity * oi.unit_price) AS monthly_rev FROM orders o JOIN order_items oi ON o.id = oi.order_id WHERE o.status = 'completed' GROUP BY month) SELECT month, monthly_rev, LAG(monthly_rev) OVER (ORDER BY month ASC) AS prev_rev, monthly_rev - LAG(monthly_rev) OVER (ORDER BY month ASC) AS diff FROM monthly ORDER BY month ASC;",
      checkOrder: true
    },
    {
      id: 47, stage: 5, db: 'ecommerce', diff: 'hard', tags: ['LEAD'],
      title: { en: 'Next order date per customer', 'zh-TW': '顧客下次下單日期（LEAD）' },
      prompt: {
        en: 'For completed orders of customer_id = 1, return id, order_date, and next_order_date using LEAD(), ordered by order_date ASC.',
        'zh-TW': '針對 customer_id = 1 的已完成訂單，回傳 id、order_date 與使用 LEAD() 取得的下一次訂購日期 next_order_date，依日期升冪排序。'
      },
      hint: {
        en: 'LEAD(order_date) OVER (ORDER BY order_date ASC)',
        'zh-TW': '使用 LEAD(order_date) OVER (ORDER BY order_date ASC)。'
      },
      starter: '',
      solution: "SELECT id, order_date, LEAD(order_date) OVER (ORDER BY order_date ASC) AS next_order_date FROM orders WHERE customer_id = 1 AND status = 'completed' ORDER BY order_date ASC;",
      checkOrder: true
    },
    {
      id: 48, stage: 5, db: 'ecommerce', diff: 'hard', tags: ['SUM OVER', 'SHARE'],
      title: { en: 'Revenue share by category (%)', 'zh-TW': '各分類營收佔比（%）' },
      prompt: {
        en: 'Compute each category’s completed revenue and its percentage share of total completed revenue (rounded to 1 decimal, pct_share), ordered by revenue DESC.',
        'zh-TW': '計算各分類已完成營收（revenue）及其佔全店總營收的百分比（pct_share，四捨五入至小數 1 位），依 revenue 降冪排序。'
      },
      hint: {
        en: 'Divide revenue by SUM(revenue) OVER () and multiply by 100.0.',
        'zh-TW': '使用 ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_share。'
      },
      starter: '',
      solution: "WITH cat_rev AS (SELECT c.name AS category, SUM(oi.quantity * oi.unit_price) AS revenue FROM categories c JOIN products p ON c.id = p.category_id JOIN order_items oi ON p.id = oi.product_id JOIN orders o ON oi.order_id = o.id WHERE o.status = 'completed' GROUP BY c.id, c.name) SELECT category, revenue, ROUND(100.0 * revenue / SUM(revenue) OVER (), 1) AS pct_share FROM cat_rev ORDER BY revenue DESC;",
      checkOrder: true
    },
    {
      id: 49, stage: 5, db: 'campus', diff: 'hard', tags: ['AVG OVER', 'PARTITION BY'],
      title: { en: 'Instructor salary vs dept average', 'zh-TW': '教師薪資與系所均薪比較' },
      prompt: {
        en: 'Return instructor name, department_id, salary, and dept_avg (department average salary rounded to 0 decimals) using a window function, ordered by department_id ASC, salary DESC.',
        'zh-TW': '使用視窗函數保留每位教師資料，回傳 name、department_id、salary 與該系平均薪資 dept_avg（取整數），依 department_id 升冪、salary 降冪排序。'
      },
      hint: {
        en: 'Use ROUND(AVG(salary) OVER (PARTITION BY department_id), 0) AS dept_avg.',
        'zh-TW': '使用 ROUND(AVG(salary) OVER (PARTITION BY department_id), 0) AS dept_avg。'
      },
      starter: '',
      solution: 'SELECT name, department_id, salary, ROUND(AVG(salary) OVER (PARTITION BY department_id), 0) AS dept_avg FROM instructors ORDER BY department_id ASC, salary DESC;',
      checkOrder: true
    },
    {
      id: 50, stage: 5, db: 'campus', diff: 'hard', tags: ['CTE', 'DENSE_RANK'],
      title: { en: 'Top student per department (Capstone)', 'zh-TW': '終極綜合：各系榜首學生' },
      prompt: {
        en: 'Using CTEs and window functions, find each student’s average graded score (rounded to 1 decimal, avg_score), rank them within their department, and return the top student(s) per department: department, student, avg_score.',
        'zh-TW': '綜合運用 CTE 與視窗函數：計算每位學生已評分課程的平均分數 avg_score（小數 1 位），在各系內排名後找出各系榜首（若同分並列一併顯示），回傳 department、student 與 avg_score，依 avg_score 降冪排序。'
      },
      hint: {
        en: 'CTE 1 calculates student avg_score; CTE 2 applies DENSE_RANK() OVER (PARTITION BY department ORDER BY avg_score DESC); outer query filters rnk = 1.',
        'zh-TW': 'CTE 1 計算每位學生 avg_score；CTE 2 以 DENSE_RANK() OVER (PARTITION BY department ORDER BY avg_score DESC) 排名；外層篩選 rnk = 1。'
      },
      starter: 'WITH student_avg AS (\n  \n),\nranked AS (\n  \n)\nSELECT department, student, avg_score\nFROM ranked\nWHERE rnk = 1\nORDER BY avg_score DESC;',
      solution: 'WITH student_avg AS (SELECT d.name AS department, s.name AS student, ROUND(AVG(e.score), 1) AS avg_score FROM departments d JOIN students s ON d.id = s.department_id JOIN enrollments e ON s.id = e.student_id WHERE e.score IS NOT NULL GROUP BY d.name, s.id, s.name), ranked AS (SELECT department, student, avg_score, DENSE_RANK() OVER (PARTITION BY department ORDER BY avg_score DESC) AS rnk FROM student_avg) SELECT department, student, avg_score FROM ranked WHERE rnk = 1 ORDER BY avg_score DESC;',
      checkOrder: true
    }
  ];

  if (typeof module !== 'undefined' && module.exports) module.exports = { STAGES, CHALLENGES };
  if (root) {
    root.SQL_STAGES = STAGES;
    root.SQL_CHALLENGES = CHALLENGES;
  }
})(typeof window !== 'undefined' ? window : globalThis);
