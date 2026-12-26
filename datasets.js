'use strict';

// Built-in E-commerce and Campus sample databases (100% synthetic, zero PII).
(function (root) {
  function table(name, cols, rows) {
    return {
      name,
      columns: cols.map(([cName, type, pk]) => ({ name: cName, type, pk: Boolean(pk) })),
      rows: rows.map(vals => {
        const obj = {};
        cols.forEach(([cName], idx) => { obj[cName] = vals[idx]; });
        return obj;
      })
    };
  }

  const DATASETS = {
    ecommerce: {
      id: 'ecommerce',
      name: { en: 'E-commerce Store', 'zh-TW': '電商商店' },
      desc: {
        en: 'Customers, categories, products, orders & order items with NULL coupons, referrals and unsold items.',
        'zh-TW': '顧客、分類、商品、訂單與明細，含未填折扣碼、推薦人與未售出商品等真實邊界情境。'
      },
      defaultQuery: [
        '-- Sample query (Ctrl+Enter / ⌘Enter)',
        'SELECT c.name, c.city, COUNT(o.id) AS orders, ROUND(SUM(oi.quantity * oi.unit_price), 0) AS revenue',
        'FROM customers c',
        'JOIN orders o ON c.id = o.customer_id',
        'JOIN order_items oi ON o.id = oi.order_id',
        "WHERE o.status = 'completed'",
        'GROUP BY c.id, c.name, c.city',
        'ORDER BY revenue DESC',
        'LIMIT 6;'
      ].join('\n'),
      tables: {
        customers: table('customers', [
          ['id', 'INTEGER', true], ['name', 'TEXT'], ['city', 'TEXT'],
          ['tier', 'TEXT'], ['signup_date', 'TEXT'], ['referred_by', 'INTEGER']
        ], [
          [1, 'Lin Mei', 'Taipei', 'gold', '2024-01-12', null],
          [2, 'Chen Wei', 'Taichung', 'silver', '2024-02-03', 1],
          [3, 'Wang Yu', 'Taipei', 'gold', '2024-02-18', 1],
          [4, 'Huang Min', 'Kaohsiung', 'bronze', '2024-03-09', null],
          [5, 'Alex Kim', 'Taipei', 'silver', '2024-03-22', 2],
          [6, 'Sarah Lee', 'Tainan', 'gold', '2024-04-11', 3],
          [7, 'Wu Hao', 'Taichung', 'bronze', '2024-05-05', 4],
          [8, 'Maya Patel', 'Hsinchu', 'silver', '2024-05-19', 1],
          [9, 'Chang An', 'Kaohsiung', 'bronze', '2024-06-08', null],
          [10, 'David Park', 'Taipei', 'gold', '2024-06-27', 3],
          [11, 'Liu Fang', 'Tainan', 'silver', '2024-07-15', 6],
          [12, 'Noah Chen', 'Hsinchu', 'bronze', '2024-08-04', null],
          [13, 'Kuo Jia', 'Taipei', 'bronze', '2024-09-01', 5],
          [14, 'Emma Wu', 'Taichung', 'silver', '2024-09-18', 2]
        ]),
        categories: table('categories', [
          ['id', 'INTEGER', true], ['name', 'TEXT'], ['parent_id', 'INTEGER']
        ], [
          [1, 'Home & Living', null],
          [2, 'Electronics', null],
          [3, 'Coffee & Tea', 1],
          [4, 'Desk Gear', 1],
          [5, 'Audio', 2],
          [6, 'Stationery', 4]
        ]),
        products: table('products', [
          ['id', 'INTEGER', true], ['name', 'TEXT'], ['category_id', 'INTEGER'],
          ['price', 'REAL'], ['stock', 'INTEGER'], ['active', 'INTEGER']
        ], [
          [1, 'Pour-Over Kettle', 3, 1450, 22, 1],
          [2, 'Ceramic Dripper', 3, 580, 45, 1],
          [3, 'Burr Coffee Grinder', 3, 2890, 12, 1],
          [4, 'Walnut Monitor Stand', 4, 1980, 15, 1],
          [5, 'LED Desk Lamp', 4, 1650, 30, 1],
          [6, 'Felt Desk Mat', 4, 620, 60, 1],
          [7, 'Studio Headphones', 5, 4200, 9, 1],
          [8, 'USB Condenser Mic', 5, 2550, 18, 1],
          [9, 'Mini Speaker', 5, 1290, 25, 1],
          [10, 'Fountain Pen', 6, 890, 40, 1],
          [11, 'Dot Grid Notebook', 6, 360, 120, 1],
          [12, 'Brass Ruler', 6, 480, 0, 0],
          [13, 'Matcha Whisk Set', 3, 950, 14, 1],
          [14, 'Aluminum Laptop Stand', 4, 1380, 20, 1],
          [15, 'Noise-Cancel Earbuds', 5, 3600, 5, 1],
          [16, 'Leather Pen Sleeve', 6, 720, 16, 1]
        ]),
        orders: table('orders', [
          ['id', 'INTEGER', true], ['customer_id', 'INTEGER'], ['order_date', 'TEXT'],
          ['status', 'TEXT'], ['coupon_code', 'TEXT']
        ], [
          [101, 1, '2024-07-03', 'completed', 'WELCOME10'],
          [102, 2, '2024-07-08', 'completed', null],
          [103, 3, '2024-07-12', 'completed', 'SUMMER15'],
          [104, 1, '2024-07-20', 'completed', null],
          [105, 4, '2024-07-25', 'cancelled', null],
          [106, 5, '2024-08-02', 'completed', 'WELCOME10'],
          [107, 6, '2024-08-07', 'completed', null],
          [108, 3, '2024-08-14', 'completed', null],
          [109, 7, '2024-08-19', 'pending', null],
          [110, 8, '2024-08-26', 'completed', 'FREESHIP'],
          [111, 1, '2024-09-04', 'completed', null],
          [112, 10, '2024-09-09', 'completed', 'VIP20'],
          [113, 2, '2024-09-15', 'refunded', 'WELCOME10'],
          [114, 6, '2024-09-21', 'completed', 'AUTUMN10'],
          [115, 5, '2024-09-28', 'completed', null],
          [116, 11, '2024-10-03', 'completed', null],
          [117, 10, '2024-10-08', 'completed', 'VIP20'],
          [118, 8, '2024-10-14', 'completed', null],
          [119, 3, '2024-10-20', 'completed', null],
          [120, 4, '2024-10-25', 'completed', 'WELCOME10'],
          [121, 9, '2024-11-02', 'cancelled', null],
          [122, 6, '2024-11-07', 'completed', null],
          [123, 1, '2024-11-12', 'completed', 'VIP20'],
          [124, 10, '2024-11-18', 'completed', null],
          [125, 2, '2024-11-24', 'completed', 'AUTUMN10'],
          [126, 11, '2024-12-01', 'pending', null]
        ]),
        order_items: table('order_items', [
          ['id', 'INTEGER', true], ['order_id', 'INTEGER'], ['product_id', 'INTEGER'],
          ['quantity', 'INTEGER'], ['unit_price', 'REAL']
        ], [
          [1, 101, 1, 1, 1450], [2, 101, 2, 2, 580],
          [3, 102, 5, 1, 1650], [4, 102, 11, 3, 360],
          [5, 103, 7, 1, 4200], [6, 103, 6, 1, 620],
          [7, 104, 3, 1, 2890], [8, 104, 13, 1, 950],
          [9, 105, 9, 1, 1290],
          [10, 106, 4, 1, 1980], [11, 106, 14, 1, 1380],
          [12, 107, 1, 1, 1450], [13, 107, 10, 2, 890],
          [14, 108, 8, 1, 2550], [15, 108, 6, 2, 620],
          [16, 109, 11, 2, 360],
          [17, 110, 2, 1, 580], [18, 110, 13, 1, 950],
          [19, 111, 15, 1, 3600],
          [20, 112, 7, 1, 4200], [21, 112, 8, 1, 2550],
          [22, 113, 9, 1, 1290],
          [23, 114, 3, 1, 2890], [24, 114, 2, 1, 580],
          [25, 115, 5, 2, 1650],
          [26, 116, 10, 1, 890], [27, 116, 11, 4, 360],
          [28, 117, 4, 1, 1980], [29, 117, 5, 1, 1650],
          [30, 118, 14, 1, 1380], [31, 118, 6, 1, 620],
          [32, 119, 15, 1, 3600], [33, 119, 1, 1, 1450],
          [34, 120, 9, 2, 1290],
          [35, 121, 11, 1, 360],
          [36, 122, 7, 1, 4200],
          [37, 123, 10, 2, 890], [38, 123, 3, 1, 2890],
          [39, 124, 15, 1, 3600], [40, 124, 14, 1, 1380],
          [41, 125, 1, 1, 1450], [42, 125, 13, 2, 950],
          [43, 126, 2, 2, 580]
        ])
      }
    },
    campus: {
      id: 'campus',
      name: { en: 'Campus Records', 'zh-TW': '校園教務' },
      desc: {
        en: 'Departments, instructors, students, courses & enrollments with NULL in-progress grades.',
        'zh-TW': '系所、教師、學生、課程與選課成績，含尚未評分的進行中修課紀錄。'
      },
      defaultQuery: [
        '-- Campus database sample query',
        'SELECT d.name AS department, COUNT(DISTINCT s.id) AS students, ROUND(AVG(e.score), 1) AS avg_score',
        'FROM departments d',
        'LEFT JOIN students s ON d.id = s.department_id',
        'LEFT JOIN enrollments e ON s.id = e.student_id',
        'GROUP BY d.id, d.name',
        'ORDER BY avg_score DESC;'
      ].join('\n'),
      tables: {
        departments: table('departments', [
          ['id', 'INTEGER', true], ['name', 'TEXT'], ['building', 'TEXT'], ['budget', 'INTEGER']
        ], [
          [1, 'Computer Science', 'North Hall', 8200000],
          [2, 'Design', 'Studio East', 5400000],
          [3, 'Economics', 'Main Building', 4600000],
          [4, 'Literature', 'Humanities', 3200000],
          [5, 'Physics', 'Science Wing', 7100000]
        ]),
        instructors: table('instructors', [
          ['id', 'INTEGER', true], ['name', 'TEXT'], ['department_id', 'INTEGER'],
          ['salary', 'INTEGER'], ['hire_date', 'TEXT']
        ], [
          [1, 'Dr. Lin Po', 1, 145000, '2016-08-01'],
          [2, 'Dr. Chen Huei', 1, 132000, '2019-02-01'],
          [3, 'Prof. Sato Ken', 2, 118000, '2018-08-01'],
          [4, 'Dr. Wang Yi', 3, 128000, '2015-08-01'],
          [5, 'Prof. Hsu Ting', 4, 106000, '2020-02-01'],
          [6, 'Dr. Tsai Jun', 5, 138000, '2017-08-01'],
          [7, 'Dr. Park Mina', 2, 112000, '2021-08-01']
        ]),
        students: table('students', [
          ['id', 'INTEGER', true], ['name', 'TEXT'], ['department_id', 'INTEGER'],
          ['grade_year', 'INTEGER'], ['city', 'TEXT'], ['advisor_id', 'INTEGER']
        ], [
          [1, 'Alice Huang', 1, 3, 'Taipei', 1],
          [2, 'Ben Lin', 1, 2, 'Taichung', 2],
          [3, 'Chloe Wu', 1, 4, 'Taipei', 1],
          [4, 'Daniel Kao', 2, 2, 'Tainan', 3],
          [5, 'Eva Chang', 2, 3, 'Kaohsiung', 7],
          [6, 'Frank Tsai', 2, 1, 'Taipei', 3],
          [7, 'Grace Liu', 3, 4, 'Hsinchu', 4],
          [8, 'Henry Chou', 3, 2, 'Taichung', 4],
          [9, 'Iris Yang', 3, 3, 'Taipei', 4],
          [10, 'Jack Su', 4, 1, 'Tainan', 5],
          [11, 'Kelly Cheng', 4, 3, 'Kaohsiung', 5],
          [12, 'Leo Ho', 5, 4, 'Taipei', 6],
          [13, 'Mia Lai', 5, 2, 'Hsinchu', 6],
          [14, 'Oscar Yeh', 1, 1, 'Taichung', 2]
        ]),
        courses: table('courses', [
          ['id', 'INTEGER', true], ['code', 'TEXT'], ['title', 'TEXT'],
          ['department_id', 'INTEGER'], ['credits', 'INTEGER'], ['capacity', 'INTEGER']
        ], [
          [1, 'CS101', 'Database Systems', 1, 3, 60],
          [2, 'CS202', 'Algorithms', 1, 3, 50],
          [3, 'CS305', 'Machine Learning', 1, 3, 40],
          [4, 'DES110', 'Typography', 2, 2, 35],
          [5, 'DES220', 'UI Prototyping', 2, 3, 30],
          [6, 'ECO101', 'Microeconomics', 3, 3, 80],
          [7, 'ECO210', 'Econometrics', 3, 3, 45],
          [8, 'LIT105', 'World Poetry', 4, 2, 40],
          [9, 'PHY101', 'Classical Mechanics', 5, 4, 55],
          [10, 'PHY240', 'Quantum Optics', 5, 3, 25]
        ]),
        enrollments: table('enrollments', [
          ['id', 'INTEGER', true], ['student_id', 'INTEGER'], ['course_id', 'INTEGER'],
          ['semester', 'TEXT'], ['score', 'INTEGER']
        ], [
          [1, 1, 1, '2024F', 92], [2, 1, 2, '2024F', 88], [3, 1, 6, '2024F', 84],
          [4, 2, 1, '2024F', 79], [5, 2, 2, '2024F', 73],
          [6, 3, 1, '2024F', 95], [7, 3, 3, '2024F', 91], [8, 3, 9, '2024F', 86],
          [9, 4, 4, '2024F', 88], [10, 4, 5, '2024F', 81],
          [11, 5, 4, '2024F', 93], [12, 5, 5, '2024F', 90], [13, 5, 1, '2024F', 82],
          [14, 6, 4, '2024F', 68],
          [15, 7, 6, '2024F', 94], [16, 7, 7, '2024F', 89], [17, 7, 1, '2024F', 82],
          [18, 8, 6, '2024F', 71], [19, 8, 7, '2024F', 64],
          [20, 9, 6, '2024F', 87], [21, 9, 7, '2024F', 85],
          [22, 10, 8, '2024F', 77],
          [23, 11, 8, '2024F', 91], [24, 11, 4, '2024F', 83],
          [25, 12, 9, '2024F', 90], [26, 12, 10, '2024F', 96],
          [27, 13, 9, '2024F', 78], [28, 13, 1, '2024F', null],
          [29, 14, 1, '2025S', null], [30, 1, 3, '2025S', null],
          [31, 4, 1, '2025S', 74], [32, 6, 8, '2025S', 58],
          [33, 8, 1, '2025S', null], [34, 12, 2, '2025S', 84]
        ])
      }
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = { DATASETS };
  if (root) root.SQL_DATASETS = DATASETS;
})(typeof window !== 'undefined' ? window : globalThis);
