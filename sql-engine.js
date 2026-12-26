'use strict';

// Pure JavaScript relational SQL engine for SQL Sandbox (zero dependencies, CSP-safe).
// Supports SELECT, WITH (CTE), JOINs, GROUP BY, HAVING, subqueries (correlated),
// window functions (OVER), set ops (UNION/INTERSECT/EXCEPT), INSERT/UPDATE/DELETE,
// CREATE/DROP TABLE, and deterministic challenge grading.
(function (root) {
  const MAX_INTERMEDIATE_ROWS = 50000;

  class SqlError extends Error {
    constructor(message, code = 'SQL_ERROR', hint = '') {
      super(message);
      this.name = 'SqlError';
      this.code = code;
      this.hint = hint;
    }
  }

  const KEYWORDS = new Set([
    'SELECT', 'DISTINCT', 'ALL', 'FROM', 'AS', 'WHERE', 'AND', 'OR', 'NOT',
    'JOIN', 'INNER', 'LEFT', 'RIGHT', 'FULL', 'OUTER', 'CROSS', 'ON', 'USING',
    'GROUP', 'BY', 'HAVING', 'ORDER', 'ASC', 'DESC', 'NULLS', 'FIRST', 'LAST',
    'LIMIT', 'OFFSET', 'UNION', 'INTERSECT', 'EXCEPT', 'WITH',
    'IN', 'IS', 'NULL', 'TRUE', 'FALSE', 'LIKE', 'ILIKE', 'BETWEEN', 'EXISTS',
    'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'CAST',
    'OVER', 'PARTITION', 'ROWS', 'RANGE', 'UNBOUNDED', 'PRECEDING', 'FOLLOWING', 'CURRENT', 'ROW',
    'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE',
    'CREATE', 'TABLE', 'DROP', 'IF', 'PRIMARY', 'KEY', 'AUTOINCREMENT', 'DEFAULT', 'UNIQUE', 'CHECK', 'REFERENCES', 'FOREIGN',
    'FILTER'
  ]);

  function tokenize(sql) {
    const tokens = [];
    let i = 0;
    const n = sql.length;
    while (i < n) {
      const ch = sql[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '-' && sql[i + 1] === '-') {
        i += 2;
        while (i < n && sql[i] !== '\n') i++;
        continue;
      }
      if (ch === '/' && sql[i + 1] === '*') {
        const end = sql.indexOf('*/', i + 2);
        if (end === -1) throw new SqlError('Unclosed block comment /* ... */', 'SYNTAX');
        i = end + 2;
        continue;
      }
      if (ch === "'") {
        let j = i + 1;
        let val = '';
        let closed = false;
        while (j < n) {
          if (sql[j] === "'") {
            if (sql[j + 1] === "'") { val += "'"; j += 2; }
            else { closed = true; j++; break; }
          } else {
            val += sql[j++];
          }
        }
        if (!closed) throw new SqlError('Unclosed string literal starting at position ' + (i + 1), 'SYNTAX');
        tokens.push({ type: 'STRING', value: val, raw: sql.slice(i, j), pos: i });
        i = j;
        continue;
      }
      if (ch === '"' || ch === '`') {
        const quote = ch;
        let j = i + 1;
        let val = '';
        let closed = false;
        while (j < n) {
          if (sql[j] === quote) {
            if (sql[j + 1] === quote) { val += quote; j += 2; }
            else { closed = true; j++; break; }
          } else {
            val += sql[j++];
          }
        }
        if (!closed) throw new SqlError('Unclosed quoted identifier starting at position ' + (i + 1), 'SYNTAX');
        tokens.push({ type: 'IDENT', value: val, quoted: true, raw: sql.slice(i, j), pos: i });
        i = j;
        continue;
      }
      if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(sql[i + 1] || ''))) {
        let j = i;
        let hasDot = false;
        while (j < n && /[0-9]/.test(sql[j])) j++;
        if (sql[j] === '.') {
          hasDot = true;
          j++;
          while (j < n && /[0-9]/.test(sql[j])) j++;
        }
        if ((sql[j] === 'e' || sql[j] === 'E') && /[0-9+-]/.test(sql[j + 1] || '')) {
          hasDot = true;
          j++;
          if (sql[j] === '+' || sql[j] === '-') j++;
          while (j < n && /[0-9]/.test(sql[j])) j++;
        }
        const raw = sql.slice(i, j);
        tokens.push({ type: 'NUMBER', value: hasDot ? parseFloat(raw) : parseInt(raw, 10), raw, pos: i });
        i = j;
        continue;
      }
      const two = sql.slice(i, i + 2);
      if (two === '!=' || two === '<>' || two === '<=' || two === '>=' || two === '||') {
        tokens.push({ type: 'OP', value: two, raw: two, pos: i });
        i += 2;
        continue;
      }
      if ('=<>+-*/%(),.;'.includes(ch)) {
        const type = '(),.;'.includes(ch) ? 'PUNCT' : 'OP';
        tokens.push({ type, value: ch, raw: ch, pos: i });
        i++;
        continue;
      }
      if (/[A-Za-z_\u0080-\uffff]/.test(ch)) {
        let j = i;
        while (j < n && /[A-Za-z0-9_$\u0080-\uffff]/.test(sql[j])) j++;
        const raw = sql.slice(i, j);
        const upper = raw.toUpperCase();
        if (KEYWORDS.has(upper)) {
          tokens.push({ type: 'KW', value: upper, raw, pos: i });
        } else {
          tokens.push({ type: 'IDENT', value: raw, quoted: false, raw, pos: i });
        }
        i = j;
        continue;
      }
      throw new SqlError('Unexpected character "' + ch + '" at position ' + (i + 1), 'SYNTAX');
    }
    return tokens;
  }

  function suggest(word, candidates) {
    if (!candidates || !candidates.length) return '';
    const w = String(word).toLowerCase();
    let best = '';
    let bestDist = Infinity;
    for (const c of candidates) {
      const s = String(c).toLowerCase();
      if (s === w) continue;
      const d = levenshtein(w, s);
      if (d < bestDist && d <= Math.max(2, Math.floor(s.length / 2))) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }

  function Parser(tokens) {
    let pos = 0;
    let winCounter = 0;

    const peek = (off = 0) => tokens[pos + off] || null;
    const isKW = (kw, off = 0) => {
      const t = peek(off);
      return t && t.type === 'KW' && t.value === kw;
    };
    const isPunct = (p, off = 0) => {
      const t = peek(off);
      return t && t.type === 'PUNCT' && t.value === p;
    };
    const isOp = (o, off = 0) => {
      const t = peek(off);
      return t && t.type === 'OP' && t.value === o;
    };
    const advance = () => tokens[pos++];
    const expectKW = kw => {
      if (!isKW(kw)) {
        const t = peek();
        throw new SqlError('Expected ' + kw + (t ? ' near "' + t.raw + '"' : ' at end of query'), 'SYNTAX');
      }
      return advance();
    };
    const expectPunct = p => {
      if (!isPunct(p)) {
        const t = peek();
        throw new SqlError('Expected "' + p + '"' + (t ? ' near "' + t.raw + '"' : ' at end of query'), 'SYNTAX');
      }
      return advance();
    };
    const parseIdent = (allowKeywords = false) => {
      const t = peek();
      if (!t) throw new SqlError('Expected identifier at end of query', 'SYNTAX');
      if (t.type === 'IDENT') return advance().value;
      if (allowKeywords && t.type === 'KW') return advance().raw;
      throw new SqlError('Expected identifier near "' + t.raw + '"', 'SYNTAX');
    };
    const parseAlias = () => {
      if (isKW('AS')) {
        advance();
        const t = peek();
        if (t && (t.type === 'IDENT' || t.type === 'STRING' || t.type === 'KW')) {
          return advance().type === 'KW' ? t.raw : t.value;
        }
        throw new SqlError('Expected alias name after AS', 'SYNTAX');
      }
      const t = peek();
      if (t && t.type === 'IDENT') return advance().value;
      return null;
    };
    const isClauseStart = () => {
      const t = peek();
      if (!t) return true;
      if (t.type === 'PUNCT' && (t.value === ')' || t.value === ';' || t.value === ',')) return true;
      if (t.type === 'KW') {
        return ['FROM', 'WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET',
          'UNION', 'INTERSECT', 'EXCEPT', 'JOIN', 'INNER', 'LEFT', 'RIGHT',
          'FULL', 'CROSS', 'ON', 'USING', 'SET', 'VALUES', 'WHEN', 'THEN', 'ELSE', 'END'].includes(t.value);
      }
      return false;
    };

    function parseStatements() {
      const stmts = [];
      while (peek()) {
        while (isPunct(';')) advance();
        if (!peek()) break;
        stmts.push(parseStatement());
        while (isPunct(';')) advance();
      }
      return stmts;
    }

    function parseStatement() {
      if (isKW('WITH')) return parseWith();
      if (isKW('SELECT')) return parseSetOp();
      if (isPunct('(')) return parseSetOp();
      if (isKW('INSERT')) return parseInsert();
      if (isKW('UPDATE')) return parseUpdate();
      if (isKW('DELETE')) return parseDelete();
      if (isKW('CREATE')) return parseCreateTable();
      if (isKW('DROP')) return parseDropTable();
      const t = peek();
      throw new SqlError('Unsupported statement starting with "' + (t ? t.raw : '') + '"', 'SYNTAX');
    }

    function parseWith() {
      expectKW('WITH');
      const ctes = [];
      while (true) {
        const name = parseIdent(true);
        let columns = null;
        if (isPunct('(')) {
          advance();
          columns = [];
          do {
            columns.push(parseIdent(true));
            if (isPunct(',')) advance(); else break;
          } while (true);
          expectPunct(')');
        }
        expectKW('AS');
        expectPunct('(');
        const query = parseQuery();
        expectPunct(')');
        ctes.push({ name, columns, query });
        if (isPunct(',')) advance(); else break;
      }
      const main = parseSetOp();
      main.ctes = ctes;
      return main;
    }

    function parseQuery() {
      if (isKW('WITH')) return parseWith();
      return parseSetOp();
    }

    function parseSetOp() {
      let left;
      if (isPunct('(')) {
        advance();
        left = parseQuery();
        expectPunct(')');
      } else {
        left = parseSelectCore(true);
      }
      while (isKW('UNION') || isKW('INTERSECT') || isKW('EXCEPT')) {
        const op = advance().value;
        let all = false;
        if (isKW('ALL')) { advance(); all = true; }
        let right;
        if (isPunct('(')) {
          advance();
          right = parseQuery();
          expectPunct(')');
        } else {
          right = parseSelectCore(true);
        }
        left = { type: 'SETOP', op, all, left, right, orderBy: null, limit: null, offset: null };
      }
      if (isKW('ORDER')) {
        const orderBy = parseOrderBy();
        if (left.type === 'SELECT' && !left.orderBy) left.orderBy = orderBy;
        else left = { type: 'WRAP', query: left, orderBy, limit: null, offset: null };
      }
      if (isKW('LIMIT')) {
        const lim = parseLimit();
        if (left.type === 'SELECT' && left.limit === null) {
          left.limit = lim.limit;
          left.offset = lim.offset;
        } else if (left.type === 'WRAP' && left.limit === null) {
          left.limit = lim.limit;
          left.offset = lim.offset;
        } else {
          left = { type: 'WRAP', query: left, orderBy: null, limit: lim.limit, offset: lim.offset };
        }
      }
      return left;
    }

    function parseSelectCore(deferOrderLimit = false) {
      expectKW('SELECT');
      let distinct = false;
      if (isKW('DISTINCT')) { advance(); distinct = true; }
      else if (isKW('ALL')) { advance(); }
      const columns = [];
      do {
        if (isOp('*')) {
          advance();
          columns.push({ type: 'STAR', table: null });
        } else if (peek() && (peek().type === 'IDENT' || peek().type === 'KW') && isPunct('.', 1) && isOp('*', 2)) {
          const tbl = advance().value;
          advance(); // .
          advance(); // *
          columns.push({ type: 'STAR', table: tbl });
        } else {
          const expr = parseExpr();
          const alias = isClauseStart() ? null : parseAlias();
          columns.push({ type: 'EXPR', expr, alias });
        }
        if (isPunct(',')) advance(); else break;
      } while (true);

      let from = null;
      if (isKW('FROM')) {
        advance();
        from = parseFromClause();
      }
      let where = null;
      if (isKW('WHERE')) {
        advance();
        where = parseExpr();
      }
      let groupBy = null;
      if (isKW('GROUP')) {
        advance();
        expectKW('BY');
        groupBy = [];
        do {
          groupBy.push(parseExpr());
          if (isPunct(',')) advance(); else break;
        } while (true);
      }
      let having = null;
      if (isKW('HAVING')) {
        advance();
        having = parseExpr();
      }
      let orderBy = null;
      if (!deferOrderLimit && isKW('ORDER')) orderBy = parseOrderBy();
      let limit = null, offset = null;
      if (!deferOrderLimit && isKW('LIMIT')) {
        const lim = parseLimit();
        limit = lim.limit;
        offset = lim.offset;
      }
      return { type: 'SELECT', distinct, columns, from, where, groupBy, having, orderBy, limit, offset };
    }

    function parseOrderBy() {
      expectKW('ORDER');
      expectKW('BY');
      const items = [];
      do {
        const expr = parseExpr();
        let dir = 'ASC';
        if (isKW('ASC')) { advance(); dir = 'ASC'; }
        else if (isKW('DESC')) { advance(); dir = 'DESC'; }
        let nulls = null;
        if (isKW('NULLS')) {
          advance();
          if (isKW('FIRST')) { advance(); nulls = 'FIRST'; }
          else if (isKW('LAST')) { advance(); nulls = 'LAST'; }
          else throw new SqlError('Expected FIRST or LAST after NULLS', 'SYNTAX');
        }
        items.push({ expr, dir, nulls });
        if (isPunct(',')) advance(); else break;
      } while (true);
      return items;
    }

    function parseLimit() {
      expectKW('LIMIT');
      const limit = parseExpr();
      let offset = null;
      if (isKW('OFFSET')) {
        advance();
        offset = parseExpr();
      } else if (isPunct(',')) {
        // MySQL style LIMIT offset, count
        advance();
        offset = limit;
        const count = parseExpr();
        return { limit: count, offset };
      }
      return { limit, offset };
    }

    function parseFromClause() {
      const items = [];
      let base = parseTableRef();
      items.push({ join: null, ref: base, on: null, using: null });
      while (true) {
        if (isPunct(',')) {
          advance();
          items.push({ join: 'CROSS', ref: parseTableRef(), on: null, using: null });
          continue;
        }
        let join = null;
        if (isKW('INNER')) { advance(); expectKW('JOIN'); join = 'INNER'; }
        else if (isKW('LEFT')) { advance(); if (isKW('OUTER')) advance(); expectKW('JOIN'); join = 'LEFT'; }
        else if (isKW('RIGHT')) { advance(); if (isKW('OUTER')) advance(); expectKW('JOIN'); join = 'RIGHT'; }
        else if (isKW('FULL')) { advance(); if (isKW('OUTER')) advance(); expectKW('JOIN'); join = 'FULL'; }
        else if (isKW('CROSS')) { advance(); expectKW('JOIN'); join = 'CROSS'; }
        else if (isKW('JOIN')) { advance(); join = 'INNER'; }
        if (!join) break;
        const ref = parseTableRef();
        let on = null, using = null;
        if (isKW('ON')) {
          advance();
          on = parseExpr();
        } else if (isKW('USING')) {
          advance();
          expectPunct('(');
          using = [];
          do {
            using.push(parseIdent(true));
            if (isPunct(',')) advance(); else break;
          } while (true);
          expectPunct(')');
        }
        items.push({ join, ref, on, using });
      }
      return items;
    }

    function parseTableRef() {
      if (isPunct('(')) {
        advance();
        const subquery = parseQuery();
        expectPunct(')');
        const alias = parseAlias();
        return { kind: 'SUBQUERY', query: subquery, alias: alias || ('sub_' + pos) };
      }
      const name = parseIdent(true);
      const alias = parseAlias();
      return { kind: 'TABLE', name, alias: alias || name };
    }

    function parseInsert() {
      expectKW('INSERT');
      expectKW('INTO');
      const table = parseIdent(true);
      let columns = null;
      if (isPunct('(')) {
        advance();
        columns = [];
        do {
          columns.push(parseIdent(true));
          if (isPunct(',')) advance(); else break;
        } while (true);
        expectPunct(')');
      }
      if (isKW('VALUES')) {
        advance();
        const rows = [];
        do {
          expectPunct('(');
          const vals = [];
          do {
            vals.push(parseExpr());
            if (isPunct(',')) advance(); else break;
          } while (true);
          expectPunct(')');
          rows.push(vals);
          if (isPunct(',')) advance(); else break;
        } while (true);
        return { type: 'INSERT', table, columns, values: rows, select: null };
      }
      if (isKW('SELECT') || isKW('WITH')) {
        const select = parseQuery();
        return { type: 'INSERT', table, columns, values: null, select };
      }
      throw new SqlError('Expected VALUES or SELECT in INSERT statement', 'SYNTAX');
    }

    function parseUpdate() {
      expectKW('UPDATE');
      const table = parseIdent(true);
      const alias = isKW('SET') ? null : parseAlias();
      expectKW('SET');
      const sets = [];
      do {
        const col = parseIdent(true);
        if (!isOp('=')) throw new SqlError('Expected "=" after column ' + col, 'SYNTAX');
        advance();
        const expr = parseExpr();
        sets.push({ col, expr });
        if (isPunct(',')) advance(); else break;
      } while (true);
      let where = null;
      if (isKW('WHERE')) { advance(); where = parseExpr(); }
      return { type: 'UPDATE', table, alias: alias || table, sets, where };
    }

    function parseDelete() {
      expectKW('DELETE');
      expectKW('FROM');
      const table = parseIdent(true);
      const alias = isKW('WHERE') || !peek() || isPunct(';') ? null : parseAlias();
      let where = null;
      if (isKW('WHERE')) { advance(); where = parseExpr(); }
      return { type: 'DELETE', table, alias: alias || table, where };
    }

    function parseCreateTable() {
      expectKW('CREATE');
      expectKW('TABLE');
      let ifNotExists = false;
      if (isKW('IF')) {
        advance(); expectKW('NOT'); expectKW('EXISTS');
        ifNotExists = true;
      }
      const table = parseIdent(true);
      expectPunct('(');
      const cols = [];
      let depth = 1;
      while (peek() && depth > 0) {
        if (isKW('PRIMARY') || isKW('FOREIGN') || isKW('UNIQUE') || isKW('CHECK')) {
          while (peek()) {
            if (isPunct('(')) { depth++; advance(); continue; }
            if (isPunct(')')) {
              if (depth === 1) break;
              depth--; advance(); continue;
            }
            if (depth === 1 && isPunct(',')) break;
            advance();
          }
        } else {
          const colName = parseIdent(true);
          let colType = 'TEXT';
          const t = peek();
          if (t && (t.type === 'IDENT' || (t.type === 'KW' && !['PRIMARY', 'NOT', 'NULL', 'DEFAULT', 'UNIQUE'].includes(t.value)))) {
            colType = advance().raw.toUpperCase();
            if (isPunct('(')) {
              advance();
              while (peek() && !isPunct(')')) advance();
              expectPunct(')');
            }
          }
          let pk = false;
          while (peek()) {
            if (isPunct('(')) { depth++; advance(); continue; }
            if (isPunct(')')) {
              if (depth === 1) break;
              depth--; advance(); continue;
            }
            if (depth === 1 && isPunct(',')) break;
            if (isKW('PRIMARY')) { pk = true; }
            advance();
          }
          cols.push({ name: colName, type: colType, pk });
        }
        if (isPunct(',')) advance();
        else if (isPunct(')')) { advance(); depth--; break; }
      }
      return { type: 'CREATE_TABLE', table, ifNotExists, columns: cols };
    }

    function parseDropTable() {
      expectKW('DROP');
      expectKW('TABLE');
      let ifExists = false;
      if (isKW('IF')) { advance(); expectKW('EXISTS'); ifExists = true; }
      const table = parseIdent(true);
      return { type: 'DROP_TABLE', table, ifExists };
    }

    // Expressions
    function parseExpr() { return parseOr(); }
    function parseOr() {
      let left = parseAnd();
      while (isKW('OR')) {
        advance();
        left = { type: 'BINARY', op: 'OR', left, right: parseAnd() };
      }
      return left;
    }
    function parseAnd() {
      let left = parseNot();
      while (isKW('AND')) {
        advance();
        left = { type: 'BINARY', op: 'AND', left, right: parseNot() };
      }
      return left;
    }
    function parseNot() {
      if (isKW('NOT')) {
        advance();
        return { type: 'UNARY', op: 'NOT', arg: parseNot() };
      }
      return parseComparison();
    }
    function parseComparison() {
      let left = parseConcat();
      // IS [NOT] NULL | TRUE | FALSE
      if (isKW('IS')) {
        advance();
        let neg = false;
        if (isKW('NOT')) { advance(); neg = true; }
        if (isKW('NULL')) { advance(); return { type: 'IS_NULL', expr: left, neg }; }
        if (isKW('TRUE')) { advance(); return { type: 'IS_BOOL', expr: left, val: true, neg }; }
        if (isKW('FALSE')) { advance(); return { type: 'IS_BOOL', expr: left, val: false, neg }; }
        throw new SqlError('Expected NULL, TRUE, or FALSE after IS', 'SYNTAX');
      }
      let neg = false;
      if (isKW('NOT') && (isKW('IN', 1) || isKW('BETWEEN', 1) || isKW('LIKE', 1) || isKW('ILIKE', 1))) {
        advance();
        neg = true;
      }
      if (isKW('IN')) {
        advance();
        expectPunct('(');
        if (isKW('SELECT') || isKW('WITH')) {
          const query = parseQuery();
          expectPunct(')');
          return { type: 'IN_SUBQUERY', expr: left, query, neg };
        }
        const list = [];
        if (!isPunct(')')) {
          do {
            list.push(parseExpr());
            if (isPunct(',')) advance(); else break;
          } while (true);
        }
        expectPunct(')');
        return { type: 'IN_LIST', expr: left, list, neg };
      }
      if (isKW('BETWEEN')) {
        advance();
        const low = parseConcat();
        expectKW('AND');
        const high = parseConcat();
        return { type: 'BETWEEN', expr: left, low, high, neg };
      }
      if (isKW('LIKE') || isKW('ILIKE')) {
        advance();
        const pattern = parseConcat();
        return { type: 'LIKE', expr: left, pattern, neg };
      }
      const t = peek();
      if (t && t.type === 'OP' && ['=', '!=', '<>', '<', '<=', '>', '>='].includes(t.value)) {
        const op = advance().value;
        const right = parseConcat();
        return { type: 'BINARY', op: op === '<>' ? '!=' : op, left, right };
      }
      return left;
    }
    function parseConcat() {
      let left = parseAdditive();
      while (isOp('||')) {
        advance();
        left = { type: 'BINARY', op: '||', left, right: parseAdditive() };
      }
      return left;
    }
    function parseAdditive() {
      let left = parseMultiplicative();
      while (isOp('+') || isOp('-')) {
        const op = advance().value;
        left = { type: 'BINARY', op, left, right: parseMultiplicative() };
      }
      return left;
    }
    function parseMultiplicative() {
      let left = parseUnary();
      while (isOp('*') || isOp('/') || isOp('%')) {
        const op = advance().value;
        left = { type: 'BINARY', op, left, right: parseUnary() };
      }
      return left;
    }
    function parseUnary() {
      if (isOp('-')) { advance(); return { type: 'UNARY', op: '-', arg: parseUnary() }; }
      if (isOp('+')) { advance(); return parseUnary(); }
      return parsePrimary();
    }
    function parsePrimary() {
      const t = peek();
      if (!t) throw new SqlError('Unexpected end of expression', 'SYNTAX');
      if (t.type === 'NUMBER') { advance(); return { type: 'LIT', value: t.value }; }
      if (t.type === 'STRING') { advance(); return { type: 'LIT', value: t.value }; }
      if (isKW('NULL')) { advance(); return { type: 'LIT', value: null }; }
      if (isKW('TRUE')) { advance(); return { type: 'LIT', value: 1 }; }
      if (isKW('FALSE')) { advance(); return { type: 'LIT', value: 0 }; }
      if (isKW('EXISTS')) {
        advance();
        expectPunct('(');
        const query = parseQuery();
        expectPunct(')');
        return { type: 'EXISTS', query };
      }
      if (isKW('CASE')) {
        advance();
        let target = null;
        if (!isKW('WHEN')) target = parseExpr();
        const whens = [];
        while (isKW('WHEN')) {
          advance();
          const cond = parseExpr();
          expectKW('THEN');
          const result = parseExpr();
          whens.push({ cond, result });
        }
        let otherwise = null;
        if (isKW('ELSE')) { advance(); otherwise = parseExpr(); }
        expectKW('END');
        return { type: 'CASE', target, whens, otherwise };
      }
      if (isKW('CAST')) {
        advance();
        expectPunct('(');
        const expr = parseExpr();
        expectKW('AS');
        const targetType = (peek()?.raw || '').toUpperCase();
        advance();
        if (isPunct('(')) {
          advance();
          while (peek() && !isPunct(')')) advance();
          expectPunct(')');
        }
        expectPunct(')');
        return { type: 'CAST', expr, targetType };
      }
      if (isPunct('(')) {
        advance();
        if (isKW('SELECT') || isKW('WITH')) {
          const query = parseQuery();
          expectPunct(')');
          return { type: 'SCALAR_SUBQUERY', query };
        }
        const expr = parseExpr();
        expectPunct(')');
        return expr;
      }
      if (t.type === 'IDENT' || (t.type === 'KW' && isPunct('(', 1))) {
        if (isPunct('(', 1)) {
          const name = advance().raw.toUpperCase();
          advance(); // (
          let distinct = false;
          const args = [];
          if (!isPunct(')')) {
            if (isKW('DISTINCT')) { advance(); distinct = true; }
            if (isOp('*')) {
              advance();
              args.push({ type: 'STAR_ARG' });
            } else {
              do {
                args.push(parseExpr());
                if (isPunct(',')) advance(); else break;
              } while (true);
            }
          }
          expectPunct(')');
          let filter = null;
          if (isKW('FILTER')) {
            advance();
            expectPunct('(');
            expectKW('WHERE');
            filter = parseExpr();
            expectPunct(')');
          }
          let over = null;
          if (isKW('OVER')) {
            advance();
            expectPunct('(');
            let partitionBy = null;
            let orderBy = null;
            let frame = null;
            if (isKW('PARTITION')) {
              advance();
              expectKW('BY');
              partitionBy = [];
              do {
                partitionBy.push(parseExpr());
                if (isPunct(',')) advance(); else break;
              } while (true);
            }
            if (isKW('ORDER')) orderBy = parseOrderBy();
            if (isKW('ROWS') || isKW('RANGE')) {
              frame = parseWindowFrame();
            }
            expectPunct(')');
            over = { id: ++winCounter, partitionBy, orderBy, frame };
          }
          return { type: 'CALL', name, args, distinct, filter, over };
        }
        const first = advance().value;
        if (isPunct('.')) {
          advance();
          const col = parseIdent(true);
          return { type: 'COL', table: first, name: col };
        }
        return { type: 'COL', table: null, name: first };
      }
      throw new SqlError('Unexpected token "' + t.raw + '"', 'SYNTAX');
    }

    function parseWindowFrame() {
      const mode = advance().value; // ROWS | RANGE
      if (isKW('BETWEEN')) {
        advance();
        const start = parseFrameBound();
        expectKW('AND');
        const end = parseFrameBound();
        return { mode, start, end };
      }
      const start = parseFrameBound();
      return { mode, start, end: { kind: 'CURRENT' } };
    }

    function parseFrameBound() {
      if (isKW('UNBOUNDED')) {
        advance();
        if (isKW('PRECEDING')) { advance(); return { kind: 'UNBOUNDED_PRECEDING' }; }
        if (isKW('FOLLOWING')) { advance(); return { kind: 'UNBOUNDED_FOLLOWING' }; }
      }
      if (isKW('CURRENT')) {
        advance(); expectKW('ROW');
        return { kind: 'CURRENT' };
      }
      const n = parseExpr();
      if (isKW('PRECEDING')) { advance(); return { kind: 'PRECEDING', offset: n }; }
      if (isKW('FOLLOWING')) { advance(); return { kind: 'FOLLOWING', offset: n }; }
      throw new SqlError('Invalid window frame bound', 'SYNTAX');
    }

    return { parseStatements };
  }

  // Database cloning & helpers
  function cloneDb(db) {
    const tables = {};
    for (const [k, tbl] of Object.entries(db.tables)) {
      tables[k] = {
        name: tbl.name,
        columns: tbl.columns.map(c => ({ ...c })),
        rows: tbl.rows.map(r => ({ ...r }))
      };
    }
    return { id: db.id, tables };
  }

  function findTableKey(tables, name) {
    const lower = String(name).toLowerCase();
    for (const k of Object.keys(tables)) {
      if (k.toLowerCase() === lower) return k;
    }
    return null;
  }

  // Row representation: { sources: [{ alias, name, data }], winValues?: Map, aliases?: object }
  function makeRow(sources) {
    return { sources, winValues: null, aliases: null };
  }

  function lookupColumn(row, table, col, outerRows, ctx) {
    const colLower = col.toLowerCase();
    const tblLower = table ? table.toLowerCase() : null;

    if (!tblLower && row.aliases && Object.hasOwn(row.aliases, colLower)) {
      return row.aliases[colLower];
    }

    const searchIn = (targetRow, allowMissing) => {
      if (!targetRow) return { found: false };
      let matches = [];
      for (const src of targetRow.sources) {
        if (tblLower && src.alias.toLowerCase() !== tblLower && src.name.toLowerCase() !== tblLower) continue;
        for (const k of Object.keys(src.data)) {
          if (k.toLowerCase() === colLower) {
            matches.push(src.data[k]);
          }
        }
      }
      if (matches.length === 1) return { found: true, value: matches[0] };
      if (matches.length > 1) {
        if (targetRow.sources.every(s => s.usingCols && s.usingCols.has(colLower))) {
          return { found: true, value: matches[0] };
        }
        throw new SqlError(
          'Ambiguous column "' + (table ? table + '.' : '') + col + '"',
          'AMBIGUOUS_COLUMN',
          'Prefix it with the table name or alias.'
        );
      }
      if (!allowMissing) {
        const allCols = [];
        for (const src of targetRow.sources) {
          for (const k of Object.keys(src.data)) allCols.push(k);
        }
        const tip = suggest(col, allCols);
        throw new SqlError(
          'Unknown column "' + (table ? table + '.' : '') + col + '"',
          'UNKNOWN_COLUMN',
          tip ? 'Did you mean "' + tip + '"?' : ''
        );
      }
      return { found: false };
    };

    const hit = searchIn(row, true);
    if (hit.found) return hit.value;
    if (outerRows && outerRows.length) {
      for (let i = outerRows.length - 1; i >= 0; i--) {
        const outerHit = searchIn(outerRows[i], true);
        if (outerHit.found) return outerHit.value;
      }
    }
    return searchIn(row, false).value;
  }

  function toBool(val) {
    if (val === null || val === undefined) return false;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val !== 0;
    return val !== '' && val !== '0' && val !== false;
  }

  function toThreeVal(val) {
    if (val === null || val === undefined) return null;
    return toBool(val);
  }

  function sqlCompare(a, b) {
    if (a === null || a === undefined || b === null || b === undefined) return null;
    if (typeof a === 'number' && typeof b === 'number') {
      return a < b ? -1 : a > b ? 1 : 0;
    }
    const na = typeof a === 'number' ? a : (typeof a === 'string' && a.trim() !== '' && !isNaN(Number(a)) ? Number(a) : NaN);
    const nb = typeof b === 'number' ? b : (typeof b === 'string' && b.trim() !== '' && !isNaN(Number(b)) ? Number(b) : NaN);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) {
      return na < nb ? -1 : na > nb ? 1 : 0;
    }
    const sa = String(a), sb = String(b);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }

  function sqlEqual(a, b) {
    if (a === null || a === undefined || b === null || b === undefined) return null;
    return sqlCompare(a, b) === 0;
  }

  function toNum(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'boolean') return v ? 1 : 0;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function valueKey(v) {
    if (v === null || v === undefined) return 'N:';
    if (typeof v === 'number') return 'D:' + (Object.is(v, -0) ? 0 : v);
    if (typeof v === 'boolean') return 'D:' + (v ? 1 : 0);
    return 'S:' + String(v);
  }

  const AGG_FUNCS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'GROUP_CONCAT']);
  const WIN_ONLY_FUNCS = new Set(['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE']);

  function likeToRegex(pattern) {
    let re = '^';
    for (let i = 0; i < pattern.length; i++) {
      const ch = pattern[i];
      if (ch === '%') re += '[\\s\\S]*';
      else if (ch === '_') re += '[\\s\\S]';
      else re += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(re + '$', 'i');
  }

  function hasAggregate(node) {
    if (!node || typeof node !== 'object') return false;
    if (node.type === 'SCALAR_SUBQUERY' || node.type === 'EXISTS' || node.type === 'IN_SUBQUERY') return false;
    if (node.type === 'CALL') {
      if (node.over) return hasAggregate(node.over.partitionBy) || false;
      if (AGG_FUNCS.has(node.name)) return true;
      return node.args.some(hasAggregate) || hasAggregate(node.filter);
    }
    for (const k of ['left', 'right', 'arg', 'expr', 'low', 'high', 'pattern', 'target', 'otherwise']) {
      if (hasAggregate(node[k])) return true;
    }
    if (Array.isArray(node.list) && node.list.some(hasAggregate)) return true;
    if (Array.isArray(node.whens) && node.whens.some(w => hasAggregate(w.cond) || hasAggregate(w.result))) return true;
    return false;
  }

  function collectWindowCalls(node, out = []) {
    if (!node || typeof node !== 'object') return out;
    if (node.type === 'SCALAR_SUBQUERY' || node.type === 'EXISTS' || node.type === 'IN_SUBQUERY') return out;
    if (node.type === 'CALL') {
      if (node.over) out.push(node);
      else node.args.forEach(a => collectWindowCalls(a, out));
      return out;
    }
    for (const k of ['left', 'right', 'arg', 'expr', 'low', 'high', 'pattern', 'target', 'otherwise']) {
      collectWindowCalls(node[k], out);
    }
    if (Array.isArray(node.list)) node.list.forEach(x => collectWindowCalls(x, out));
    if (Array.isArray(node.whens)) node.whens.forEach(w => { collectWindowCalls(w.cond, out); collectWindowCalls(w.result, out); });
    return out;
  }

  function evalAggregate(call, groupRows, db, outerRows) {
    let rows = groupRows;
    if (call.filter) {
      rows = groupRows.filter(r => toBool(evalExpr(call.filter, r, db, outerRows, null)));
    }
    const name = call.name;
    if (name === 'COUNT') {
      if (call.args.length === 1 && call.args[0].type === 'STAR_ARG') return rows.length;
      if (call.args.length === 0) return rows.length;
      const vals = [];
      for (const r of rows) {
        const v = evalExpr(call.args[0], r, db, outerRows, null);
        if (v !== null && v !== undefined) vals.push(v);
      }
      if (call.distinct) return new Set(vals.map(valueKey)).size;
      return vals.length;
    }
    if (!rows.length) return null;
    const rawVals = rows.map(r => call.args.length ? evalExpr(call.args[0], r, db, outerRows, null) : null)
      .filter(v => v !== null && v !== undefined);
    if (!rawVals.length) return null;
    const vals = call.distinct ? [...new Map(rawVals.map(v => [valueKey(v), v])).values()] : rawVals;

    if (name === 'SUM') {
      let s = 0, any = false;
      for (const v of vals) { const n = toNum(v); if (n !== null) { s += n; any = true; } }
      return any ? Math.round(s * 1e12) / 1e12 : null;
    }
    if (name === 'AVG') {
      let s = 0, c = 0;
      for (const v of vals) { const n = toNum(v); if (n !== null) { s += n; c++; } }
      return c ? s / c : null;
    }
    if (name === 'MIN') {
      let best = vals[0];
      for (let i = 1; i < vals.length; i++) if (sqlCompare(vals[i], best) < 0) best = vals[i];
      return best;
    }
    if (name === 'MAX') {
      let best = vals[0];
      for (let i = 1; i < vals.length; i++) if (sqlCompare(vals[i], best) > 0) best = vals[i];
      return best;
    }
    if (name === 'GROUP_CONCAT') {
      const sep = call.args[1] ? String(evalExpr(call.args[1], rows[0], db, outerRows, null) ?? ',') : ',';
      return vals.map(String).join(sep);
    }
    throw new SqlError('Unknown aggregate function: ' + name, 'UNKNOWN_FUNCTION');
  }

  function evalScalarFunc(name, args) {
    const a0 = args[0], a1 = args[1], a2 = args[2];
    switch (name) {
      case 'UPPER': return a0 == null ? null : String(a0).toUpperCase();
      case 'LOWER': return a0 == null ? null : String(a0).toLowerCase();
      case 'LENGTH':
      case 'LEN': return a0 == null ? null : String(a0).length;
      case 'TRIM': return a0 == null ? null : String(a0).trim();
      case 'LTRIM': return a0 == null ? null : String(a0).trimStart();
      case 'RTRIM': return a0 == null ? null : String(a0).trimEnd();
      case 'SUBSTR':
      case 'SUBSTRING': {
        if (a0 == null || a1 == null) return null;
        const s = String(a0);
        let start = Number(a1);
        if (start > 0) start -= 1;
        else if (start < 0) start = Math.max(0, s.length + start);
        const len = a2 == null ? s.length : Math.max(0, Number(a2));
        return s.slice(start, start + len);
      }
      case 'REPLACE':
        if (a0 == null || a1 == null || a2 == null) return null;
        return String(a0).split(String(a1)).join(String(a2));
      case 'CONCAT':
        return args.map(x => (x == null ? '' : String(x))).join('');
      case 'INSTR':
        if (a0 == null || a1 == null) return null;
        return String(a0).indexOf(String(a1)) + 1;
      case 'LEFT':
        return (a0 == null || a1 == null) ? null : String(a0).slice(0, Math.max(0, Number(a1)));
      case 'RIGHT': {
        if (a0 == null || a1 == null) return null;
        const s = String(a0);
        const k = Math.max(0, Number(a1));
        return k === 0 ? '' : s.slice(-k);
      }
      case 'ROUND': {
        const n = toNum(a0);
        if (n === null) return null;
        const d = a1 == null ? 0 : Math.max(0, Math.floor(Number(a1)));
        const f = Math.pow(10, d);
        return Math.round((n + Number.EPSILON) * f) / f;
      }
      case 'ABS': { const n = toNum(a0); return n === null ? null : Math.abs(n); }
      case 'CEIL':
      case 'CEILING': { const n = toNum(a0); return n === null ? null : Math.ceil(n); }
      case 'FLOOR': { const n = toNum(a0); return n === null ? null : Math.floor(n); }
      case 'MOD': {
        const x = toNum(a0), y = toNum(a1);
        return (x === null || y === null || y === 0) ? null : x % y;
      }
      case 'POWER':
      case 'POW': {
        const x = toNum(a0), y = toNum(a1);
        return (x === null || y === null) ? null : Math.pow(x, y);
      }
      case 'SQRT': {
        const n = toNum(a0);
        return (n === null || n < 0) ? null : Math.sqrt(n);
      }
      case 'COALESCE':
        for (const v of args) if (v !== null && v !== undefined) return v;
        return null;
      case 'IFNULL':
        return (a0 !== null && a0 !== undefined) ? a0 : (a1 ?? null);
      case 'NULLIF':
        return sqlEqual(a0, a1) === true ? null : (a0 ?? null);
      case 'IIF':
      case 'IF':
        return toBool(a0) ? (a1 ?? null) : (a2 ?? null);
      case 'YEAR': {
        const m = /^(\d{4})/.exec(String(a0 ?? ''));
        return m ? parseInt(m[1], 10) : null;
      }
      case 'MONTH': {
        const m = /^\d{4}-(\d{2})/.exec(String(a0 ?? ''));
        return m ? parseInt(m[1], 10) : null;
      }
      case 'DAY': {
        const m = /^\d{4}-\d{2}-(\d{2})/.exec(String(a0 ?? ''));
        return m ? parseInt(m[1], 10) : null;
      }
      case 'DATE': {
        const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(a0 ?? ''));
        return m ? m[1] : null;
      }
      case 'STRFTIME': {
        if (a0 == null || a1 == null) return null;
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(a1));
        if (!m) return null;
        return String(a0)
          .replace(/%Y/g, m[1])
          .replace(/%m/g, m[2])
          .replace(/%d/g, m[3]);
      }
      default:
        throw new SqlError('Unknown function "' + name + '"', 'UNKNOWN_FUNCTION');
    }
  }

  function evalExpr(node, row, db, outerRows, groupRows) {
    if (!node) return null;
    switch (node.type) {
      case 'LIT':
        return node.value;
      case 'COL': {
        const base = groupRows ? (groupRows[0] || makeRow([])) : row;
        return lookupColumn(base, node.table, node.name, outerRows, db);
      }
      case 'UNARY': {
        const v = evalExpr(node.arg, row, db, outerRows, groupRows);
        if (node.op === '-') { const n = toNum(v); return n === null ? null : -n; }
        if (node.op === 'NOT') {
          const tv = toThreeVal(v);
          return tv === null ? null : (tv ? 0 : 1);
        }
        return v;
      }
      case 'BINARY': {
        if (node.op === 'AND') {
          const lv = toThreeVal(evalExpr(node.left, row, db, outerRows, groupRows));
          if (lv === false) return 0;
          const rv = toThreeVal(evalExpr(node.right, row, db, outerRows, groupRows));
          if (rv === false) return 0;
          if (lv === true && rv === true) return 1;
          return null;
        }
        if (node.op === 'OR') {
          const lv = toThreeVal(evalExpr(node.left, row, db, outerRows, groupRows));
          if (lv === true) return 1;
          const rv = toThreeVal(evalExpr(node.right, row, db, outerRows, groupRows));
          if (rv === true) return 1;
          if (lv === false && rv === false) return 0;
          return null;
        }
        const l = evalExpr(node.left, row, db, outerRows, groupRows);
        const r = evalExpr(node.right, row, db, outerRows, groupRows);
        if (node.op === '||') {
          if (l == null || r == null) return null;
          return String(l) + String(r);
        }
        if (['+', '-', '*', '/', '%'].includes(node.op)) {
          const nl = toNum(l), nr = toNum(r);
          if (nl === null || nr === null) return null;
          if (node.op === '+') return Math.round((nl + nr) * 1e12) / 1e12;
          if (node.op === '-') return Math.round((nl - nr) * 1e12) / 1e12;
          if (node.op === '*') return Math.round((nl * nr) * 1e12) / 1e12;
          if (node.op === '/') return nr === 0 ? null : nl / nr;
          if (node.op === '%') return nr === 0 ? null : nl % nr;
        }
        const cmp = sqlCompare(l, r);
        if (cmp === null) return null;
        switch (node.op) {
          case '=': return cmp === 0 ? 1 : 0;
          case '!=': return cmp !== 0 ? 1 : 0;
          case '<': return cmp < 0 ? 1 : 0;
          case '<=': return cmp <= 0 ? 1 : 0;
          case '>': return cmp > 0 ? 1 : 0;
          case '>=': return cmp >= 0 ? 1 : 0;
        }
        return null;
      }
      case 'IS_NULL': {
        const v = evalExpr(node.expr, row, db, outerRows, groupRows);
        const isNull = (v === null || v === undefined);
        return (node.neg ? !isNull : isNull) ? 1 : 0;
      }
      case 'IS_BOOL': {
        const tv = toThreeVal(evalExpr(node.expr, row, db, outerRows, groupRows));
        const match = tv === node.val;
        return (node.neg ? !match : match) ? 1 : 0;
      }
      case 'BETWEEN': {
        const v = evalExpr(node.expr, row, db, outerRows, groupRows);
        const lo = evalExpr(node.low, row, db, outerRows, groupRows);
        const hi = evalExpr(node.high, row, db, outerRows, groupRows);
        const c1 = sqlCompare(v, lo), c2 = sqlCompare(v, hi);
        if (c1 === null || c2 === null) return null;
        const inside = c1 >= 0 && c2 <= 0;
        return (node.neg ? !inside : inside) ? 1 : 0;
      }
      case 'LIKE': {
        const v = evalExpr(node.expr, row, db, outerRows, groupRows);
        const p = evalExpr(node.pattern, row, db, outerRows, groupRows);
        if (v == null || p == null) return null;
        const hit = likeToRegex(String(p)).test(String(v));
        return (node.neg ? !hit : hit) ? 1 : 0;
      }
      case 'IN_LIST': {
        const v = evalExpr(node.expr, row, db, outerRows, groupRows);
        if (v === null || v === undefined) return null;
        let sawNull = false;
        for (const item of node.list) {
          const iv = evalExpr(item, row, db, outerRows, groupRows);
          if (iv === null || iv === undefined) { sawNull = true; continue; }
          if (sqlEqual(v, iv) === true) return node.neg ? 0 : 1;
        }
        if (sawNull) return null;
        return node.neg ? 1 : 0;
      }
      case 'IN_SUBQUERY': {
        const v = evalExpr(node.expr, row, db, outerRows, groupRows);
        const nextOuter = [...(outerRows || []), groupRows ? (groupRows[0] || makeRow([])) : row];
        const res = evalQuery(node.query, db, nextOuter);
        if (v === null || v === undefined) return null;
        let sawNull = false;
        for (const r of res.rows) {
          const iv = r[0];
          if (iv === null || iv === undefined) { sawNull = true; continue; }
          if (sqlEqual(v, iv) === true) return node.neg ? 0 : 1;
        }
        if (sawNull) return null;
        return node.neg ? 1 : 0;
      }
      case 'EXISTS': {
        const nextOuter = [...(outerRows || []), groupRows ? (groupRows[0] || makeRow([])) : row];
        const res = evalQuery(node.query, db, nextOuter);
        return res.rows.length > 0 ? 1 : 0;
      }
      case 'SCALAR_SUBQUERY': {
        const nextOuter = [...(outerRows || []), groupRows ? (groupRows[0] || makeRow([])) : row];
        const res = evalQuery(node.query, db, nextOuter);
        if (res.rows.length === 0) return null;
        if (res.rows.length > 1) {
          throw new SqlError('Scalar subquery returned more than 1 row (' + res.rows.length + ')', 'SUBQUERY_CARDINALITY');
        }
        return res.rows[0][0] ?? null;
      }
      case 'CASE': {
        const targetVal = node.target ? evalExpr(node.target, row, db, outerRows, groupRows) : null;
        for (const w of node.whens) {
          const cv = evalExpr(w.cond, row, db, outerRows, groupRows);
          const matched = node.target ? sqlEqual(targetVal, cv) === true : toBool(cv);
          if (matched) return evalExpr(w.result, row, db, outerRows, groupRows);
        }
        return node.otherwise ? evalExpr(node.otherwise, row, db, outerRows, groupRows) : null;
      }
      case 'CAST': {
        const v = evalExpr(node.expr, row, db, outerRows, groupRows);
        if (v === null || v === undefined) return null;
        const t = node.targetType;
        if (t.startsWith('INT')) { const n = toNum(v); return n === null ? null : Math.trunc(n); }
        if (t.startsWith('REAL') || t.startsWith('FLOAT') || t.startsWith('DOUBLE') || t.startsWith('NUM') || t.startsWith('DEC')) {
          return toNum(v);
        }
        if (t.startsWith('TEXT') || t.startsWith('CHAR') || t.startsWith('VARCHAR')) return String(v);
        if (t.startsWith('BOOL')) return toBool(v) ? 1 : 0;
        return v;
      }
      case 'CALL': {
        if (node.over) {
          if (row.winValues && row.winValues.has(node.over.id)) return row.winValues.get(node.over.id);
          return null;
        }
        if (AGG_FUNCS.has(node.name)) {
          if (groupRows) return evalAggregate(node, groupRows, db, outerRows);
          throw new SqlError('Aggregate function ' + node.name + '() cannot be used here without GROUP BY', 'AGG_MISUSE');
        }
        if (WIN_ONLY_FUNCS.has(node.name)) {
          throw new SqlError('Window function ' + node.name + '() requires an OVER (...) clause', 'WINDOW_MISUSE');
        }
        const args = node.args.map(a => evalExpr(a, row, db, outerRows, groupRows));
        return evalScalarFunc(node.name, args);
      }
      default:
        throw new SqlError('Cannot evaluate expression type: ' + node.type, 'EVAL');
    }
  }

  function sortRows(items, orderBy, evalKey) {
    items.sort((a, b) => {
      for (const spec of orderBy) {
        const va = evalKey(a, spec.expr);
        const vb = evalKey(b, spec.expr);
        const aNull = va === null || va === undefined;
        const bNull = vb === null || vb === undefined;
        if (aNull && bNull) continue;
        if (aNull) return spec.nulls === 'FIRST' ? -1 : spec.nulls === 'LAST' ? 1 : (spec.dir === 'DESC' ? 1 : -1);
        if (bNull) return spec.nulls === 'FIRST' ? 1 : spec.nulls === 'LAST' ? -1 : (spec.dir === 'DESC' ? -1 : 1);
        const cmp = sqlCompare(va, vb);
        if (cmp !== 0) return spec.dir === 'DESC' ? -cmp : cmp;
      }
      return 0;
    });
  }

  function resolveTableRef(ref, db, outerRows) {
    if (ref.kind === 'SUBQUERY') {
      const res = evalQuery(ref.query, db, outerRows);
      return res.rows.map(arr => {
        const obj = {};
        res.columns.forEach((c, idx) => { obj[c] = arr[idx]; });
        return { alias: ref.alias, name: ref.alias, data: obj };
      });
    }
    const key = findTableKey(db.tables, ref.name);
    if (!key) {
      const tip = suggest(ref.name, Object.keys(db.tables));
      throw new SqlError(
        'Table "' + ref.name + '" does not exist',
        'UNKNOWN_TABLE',
        tip ? 'Did you mean "' + tip + '"?' : 'Available tables: ' + Object.keys(db.tables).join(', ')
      );
    }
    const tbl = db.tables[key];
    return tbl.rows.map(r => ({ alias: ref.alias, name: tbl.name, data: r, cols: tbl.columns.map(c => c.name) }));
  }

  function nullSource(ref, db) {
    if (ref.kind === 'SUBQUERY') {
      return { alias: ref.alias, name: ref.alias, data: {} };
    }
    const key = findTableKey(db.tables, ref.name);
    const data = {};
    if (key) {
      for (const c of db.tables[key].columns) data[c.name] = null;
    }
    return { alias: ref.alias, name: key || ref.name, data };
  }

  function evalFrom(fromItems, db, outerRows) {
    if (!fromItems || !fromItems.length) return [makeRow([])];
    const first = fromItems[0];
    let leftNullCols = first.ref.kind === 'TABLE' ? nullSource(first.ref, db) : { alias: first.ref.alias, name: first.ref.alias, data: {} };
    let rows = resolveTableRef(first.ref, db, outerRows).map(s => makeRow([s]));
    if (rows.length && !Object.keys(leftNullCols.data).length) {
      for (const k of Object.keys(rows[0].sources[0].data)) leftNullCols.data[k] = null;
    }

    for (let i = 1; i < fromItems.length; i++) {
      const step = fromItems[i];
      const rightSrcs = resolveTableRef(step.ref, db, outerRows);
      const rightNull = nullSource(step.ref, db);
      if (rightSrcs.length && !Object.keys(rightNull.data).length) {
        for (const k of Object.keys(rightSrcs[0].data)) rightNull.data[k] = null;
      }
      const next = [];
      const rightMatched = new Array(rightSrcs.length).fill(false);

      const matches = (lRow, rSrc) => {
        if (step.join === 'CROSS') return true;
        if (step.using) {
          for (const col of step.using) {
            const lv = lookupColumn(lRow, null, col, outerRows, db);
            const rv = rSrc.data[Object.keys(rSrc.data).find(k => k.toLowerCase() === col.toLowerCase())];
            if (sqlEqual(lv, rv) !== true) return false;
          }
          return true;
        }
        if (step.on) {
          const combined = makeRow([...lRow.sources, rSrc]);
          return toBool(evalExpr(step.on, combined, db, outerRows, null));
        }
        return true;
      };

      const usingSet = step.using ? new Set(step.using.map(c => c.toLowerCase())) : null;

      for (const lRow of rows) {
        let hit = false;
        for (let ri = 0; ri < rightSrcs.length; ri++) {
          const rightSource = rightSrcs[ri];
          if (matches(lRow, rightSource)) {
            hit = true;
            rightMatched[ri] = true;
            const taggedR = usingSet ? { ...rightSource, usingCols: usingSet } : rightSource;
            const taggedL = usingSet ? lRow.sources.map(s => ({ ...s, usingCols: usingSet })) : lRow.sources;
            next.push(makeRow([...taggedL, taggedR]));
            if (next.length > MAX_INTERMEDIATE_ROWS) {
              throw new SqlError('Query produced too many intermediate rows (>' + MAX_INTERMEDIATE_ROWS + ')', 'ROW_LIMIT', 'Check your JOIN ON condition.');
            }
          }
        }
        if (!hit && (step.join === 'LEFT' || step.join === 'FULL')) {
          next.push(makeRow([...lRow.sources, rightNull]));
        }
      }

      if (step.join === 'RIGHT' || step.join === 'FULL') {
        const nullSourcesTemplate = rows.length
          ? rows[0].sources.map(s => {
              const empty = {};
              for (const k of Object.keys(s.data)) empty[k] = null;
              return { alias: s.alias, name: s.name, data: empty };
            })
          : [leftNullCols];
        for (let ri = 0; ri < rightSrcs.length; ri++) {
          if (!rightMatched[ri]) {
            next.push(makeRow([...nullSourcesTemplate, rightSrcs[ri]]));
          }
        }
      }
      rows = next;
    }
    return rows;
  }

  function inferColName(col, index) {
    if (col.alias) return col.alias;
    const e = col.expr;
    if (e.type === 'COL') return e.name;
    if (e.type === 'CALL') {
      if (e.args.length === 1 && e.args[0].type === 'STAR_ARG') return e.name + '(*)';
      if (e.args.length === 1 && e.args[0].type === 'COL') return e.name + '(' + e.args[0].name + ')';
      return e.name + '()';
    }
    return 'col_' + (index + 1);
  }

  function applyWindowFunctions(winCalls, groups, db, outerRows) {
    if (!winCalls.length) return;
    // Wrap each group as a pseudo-item carrying its base row and groupRows
    const entries = groups.map((gRows, idx) => ({ idx, row: gRows[0] || makeRow([]), gRows }));
    for (const e of entries) e.row.winValues = new Map();

    for (const call of winCalls) {
      const over = call.over;
      // Partition
      const partMap = new Map();
      for (const e of entries) {
        const key = over.partitionBy
          ? JSON.stringify(over.partitionBy.map(ex => valueKey(evalExpr(ex, e.row, db, outerRows, e.gRows))))
          : '__ALL__';
        if (!partMap.has(key)) partMap.set(key, []);
        partMap.get(key).push(e);
      }

      for (const part of partMap.values()) {
        if (over.orderBy) {
          sortRows(part, over.orderBy, (item, expr) => evalExpr(expr, item.row, db, outerRows, item.gRows));
        }
        const orderKey = item => over.orderBy
          ? JSON.stringify(over.orderBy.map(o => valueKey(evalExpr(o.expr, item.row, db, outerRows, item.gRows))))
          : '';
        const peerKeys = part.map(orderKey);

        let rank = 1, denseRank = 1;
        for (let i = 0; i < part.length; i++) {
          if (i > 0 && peerKeys[i] !== peerKeys[i - 1]) {
            rank = i + 1;
            denseRank++;
          }
          const e = part[i];
          let result = null;
          if (call.name === 'ROW_NUMBER') result = i + 1;
          else if (call.name === 'RANK') result = rank;
          else if (call.name === 'DENSE_RANK') result = denseRank;
          else if (call.name === 'LAG' || call.name === 'LEAD') {
            const off = call.args[1] ? Number(evalExpr(call.args[1], e.row, db, outerRows, e.gRows)) : 1;
            const def = call.args[2] ? evalExpr(call.args[2], e.row, db, outerRows, e.gRows) : null;
            const targetIdx = call.name === 'LAG' ? i - off : i + off;
            if (targetIdx >= 0 && targetIdx < part.length) {
              result = evalExpr(call.args[0], part[targetIdx].row, db, outerRows, part[targetIdx].gRows);
            } else {
              result = def;
            }
          } else if (call.name === 'FIRST_VALUE') {
            result = evalExpr(call.args[0], part[0].row, db, outerRows, part[0].gRows);
          } else if (call.name === 'LAST_VALUE') {
            const endIdx = over.orderBy ? i : part.length - 1;
            result = evalExpr(call.args[0], part[endIdx].row, db, outerRows, part[endIdx].gRows);
          } else if (AGG_FUNCS.has(call.name)) {
            let start = 0, end = part.length - 1;
            if (over.frame) {
              const bStart = over.frame.start;
              const bEnd = over.frame.end;
              if (bStart.kind === 'UNBOUNDED_PRECEDING') start = 0;
              else if (bStart.kind === 'CURRENT') start = i;
              else if (bStart.kind === 'PRECEDING') start = Math.max(0, i - Number(evalExpr(bStart.offset, e.row, db, outerRows, e.gRows)));
              else if (bStart.kind === 'FOLLOWING') start = Math.min(part.length, i + Number(evalExpr(bStart.offset, e.row, db, outerRows, e.gRows)));
              if (bEnd.kind === 'UNBOUNDED_FOLLOWING') end = part.length - 1;
              else if (bEnd.kind === 'CURRENT') end = i;
              else if (bEnd.kind === 'PRECEDING') end = Math.max(-1, i - Number(evalExpr(bEnd.offset, e.row, db, outerRows, e.gRows)));
              else if (bEnd.kind === 'FOLLOWING') end = Math.min(part.length - 1, i + Number(evalExpr(bEnd.offset, e.row, db, outerRows, e.gRows)));
            } else if (over.orderBy) {
              // SQL default RANGE UNBOUNDED PRECEDING TO CURRENT ROW (peers included)
              start = 0;
              end = i;
              while (end + 1 < part.length && peerKeys[end + 1] === peerKeys[i]) end++;
            }
            const frameItems = start <= end ? part.slice(start, end + 1) : [];
            const vals = [];
            for (const fi of frameItems) {
              if (call.name === 'COUNT' && (!call.args.length || call.args[0].type === 'STAR_ARG')) {
                vals.push(1);
              } else {
                const v = evalExpr(call.args[0], fi.row, db, outerRows, fi.gRows);
                if (v !== null && v !== undefined) vals.push(v);
              }
            }
            if (call.name === 'COUNT') result = call.distinct ? new Set(vals.map(valueKey)).size : vals.length;
            else if (!vals.length) result = null;
            else if (call.name === 'SUM') {
              let s = 0;
              for (const v of vals) s += toNum(v) || 0;
              result = Math.round(s * 1e12) / 1e12;
            } else if (call.name === 'AVG') {
              let s = 0, c = 0;
              for (const v of vals) { const n = toNum(v); if (n !== null) { s += n; c++; } }
              result = c ? s / c : null;
            } else if (call.name === 'MIN') {
              result = vals.reduce((a, b) => (sqlCompare(b, a) < 0 ? b : a));
            } else if (call.name === 'MAX') {
              result = vals.reduce((a, b) => (sqlCompare(b, a) > 0 ? b : a));
            }
          }
          e.row.winValues.set(over.id, result);
        }
      }
    }
  }

  function evalQuery(node, baseDb, outerRows = []) {
    let db = baseDb;
    if (node.ctes && node.ctes.length) {
      db = cloneDb(baseDb);
      for (const cte of node.ctes) {
        const res = evalQuery(cte.query, db, outerRows);
        const colNames = cte.columns && cte.columns.length === res.columns.length ? cte.columns : res.columns;
        const rows = res.rows.map(arr => {
          const obj = {};
          colNames.forEach((c, idx) => { obj[c] = arr[idx]; });
          return obj;
        });
        db.tables[cte.name] = {
          name: cte.name,
          columns: colNames.map(c => ({ name: c, type: 'ANY', pk: false })),
          rows
        };
      }
    }
    if (node.type === 'WRAP') {
      const inner = evalQuery(node.query, db, outerRows);
      let rows = inner.rows.slice();
      if (node.orderBy) {
        sortRows(rows, node.orderBy, (arr, expr) => {
          if (expr.type === 'LIT' && typeof expr.value === 'number' && Number.isInteger(expr.value) && expr.value >= 1 && expr.value <= inner.columns.length) {
            return arr[expr.value - 1];
          }
          const obj = {};
          inner.columns.forEach((c, idx) => { obj[c] = arr[idx]; });
          return evalExpr(expr, makeRow([{ alias: '', name: '', data: obj }]), db, outerRows, null);
        });
      }
      if (node.limit !== null) {
        const off = node.offset ? Math.max(0, Number(evalExpr(node.offset, makeRow([]), db, outerRows, null)) || 0) : 0;
        const lim = Math.max(0, Number(evalExpr(node.limit, makeRow([]), db, outerRows, null)) || 0);
        rows = rows.slice(off, off + lim);
      }
      return { columns: inner.columns, rows };
    }
    if (node.type === 'SETOP') {
      const l = evalQuery(node.left, db, outerRows);
      const r = evalQuery(node.right, db, outerRows);
      if (l.columns.length !== r.columns.length) {
        throw new SqlError(node.op + ' requires both queries to have the same number of columns (' + l.columns.length + ' vs ' + r.columns.length + ')', 'SETOP_COLS');
      }
      const keyOf = arr => JSON.stringify(arr.map(valueKey));
      let rows = [];
      if (node.op === 'UNION') {
        if (node.all) rows = [...l.rows, ...r.rows];
        else {
          const seen = new Set();
          for (const row of [...l.rows, ...r.rows]) {
            const k = keyOf(row);
            if (!seen.has(k)) { seen.add(k); rows.push(row); }
          }
        }
      } else if (node.op === 'INTERSECT') {
        const rSet = new Set(r.rows.map(keyOf));
        const seen = new Set();
        for (const row of l.rows) {
          const k = keyOf(row);
          if (rSet.has(k) && (node.all || !seen.has(k))) { seen.add(k); rows.push(row); }
        }
      } else if (node.op === 'EXCEPT') {
        const rSet = new Set(r.rows.map(keyOf));
        const seen = new Set();
        for (const row of l.rows) {
          const k = keyOf(row);
          if (!rSet.has(k) && (node.all || !seen.has(k))) { seen.add(k); rows.push(row); }
        }
      }
      return { columns: l.columns, rows };
    }

    // Standard SELECT
    let rows = evalFrom(node.from, db, outerRows);
    if (node.where) {
      rows = rows.filter(r => toBool(evalExpr(node.where, r, db, outerRows, null)));
    }

    const usesAgg = node.columns.some(c => c.type === 'EXPR' && hasAggregate(c.expr)) ||
      hasAggregate(node.having) ||
      (node.orderBy && node.orderBy.some(o => hasAggregate(o.expr)));

    let groups;
    if (node.groupBy) {
      const map = new Map();
      // Build SELECT alias map for GROUP BY alias support
      const aliasExprs = {};
      node.columns.forEach((c, idx) => {
        if (c.type === 'EXPR' && c.alias) aliasExprs[c.alias.toLowerCase()] = c.expr;
      });
      for (const r of rows) {
        const keys = node.groupBy.map(gExpr => {
          if (gExpr.type === 'LIT' && typeof gExpr.value === 'number' && Number.isInteger(gExpr.value)) {
            const col = node.columns[gExpr.value - 1];
            if (col && col.type === 'EXPR') return valueKey(evalExpr(col.expr, r, db, outerRows, null));
          }
          if (gExpr.type === 'COL' && !gExpr.table && aliasExprs[gExpr.name.toLowerCase()]) {
            return valueKey(evalExpr(aliasExprs[gExpr.name.toLowerCase()], r, db, outerRows, null));
          }
          return valueKey(evalExpr(gExpr, r, db, outerRows, null));
        });
        const k = JSON.stringify(keys);
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(r);
      }
      groups = [...map.values()];
    } else if (usesAgg) {
      groups = [rows];
    } else {
      groups = rows.map(r => [r]);
    }

    if (node.having) {
      groups = groups.filter(g => toBool(evalExpr(node.having, g[0] || makeRow([]), db, outerRows, g)));
    }

    // Collect window calls across SELECT and ORDER BY
    const winCalls = [];
    for (const c of node.columns) if (c.type === 'EXPR') collectWindowCalls(c.expr, winCalls);
    if (node.orderBy) for (const o of node.orderBy) collectWindowCalls(o.expr, winCalls);
    if (winCalls.length && groups.length) {
      // Edge case: ungrouped SELECT with window + empty rows
      const activeGroups = groups.filter(g => g.length > 0 || usesAgg);
      applyWindowFunctions(winCalls, activeGroups, db, outerRows);
    }

    // Expand columns
    const sampleSources = rows[0]?.sources || (node.from ? node.from.map(f => nullSource(f.ref, db)) : []);
    const outCols = [];
    const expanded = [];
    for (const col of node.columns) {
      if (col.type === 'STAR') {
        for (const src of sampleSources) {
          if (col.table && src.alias.toLowerCase() !== col.table.toLowerCase() && src.name.toLowerCase() !== col.table.toLowerCase()) continue;
          const seenUsing = new Set();
          for (const k of Object.keys(src.data)) {
            if (col.table === null && src.usingCols && src.usingCols.has(k.toLowerCase())) {
              // Avoid duplicate USING column output
              if (outCols.some(existing => existing.toLowerCase() === k.toLowerCase())) continue;
              seenUsing.add(k.toLowerCase());
            }
            outCols.push(k);
            expanded.push({ kind: 'SRC_COL', table: src.alias, name: k });
          }
        }
      } else {
        const name = inferColName(col, outCols.length);
        outCols.push(name);
        expanded.push({ kind: 'EXPR', expr: col.expr, alias: name });
      }
    }

    // Project each group
    let projected = groups.map(gRows => {
      const rep = gRows[0] || makeRow([]);
      const aliases = {};
      const values = expanded.map((item, idx) => {
        const val = item.kind === 'SRC_COL'
          ? lookupColumn(rep, item.table, item.name, outerRows, db)
          : evalExpr(item.expr, rep, db, outerRows, usesAgg || node.groupBy ? gRows : null);
        aliases[outCols[idx].toLowerCase()] = val;
        return val;
      });
      return { values, aliases, rep, gRows };
    });

    // DISTINCT
    if (node.distinct) {
      const seen = new Set();
      projected = projected.filter(p => {
        const k = JSON.stringify(p.values.map(valueKey));
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    }

    // ORDER BY
    if (node.orderBy) {
      sortRows(projected, node.orderBy, (p, expr) => {
        if (expr.type === 'LIT' && typeof expr.value === 'number' && Number.isInteger(expr.value) && expr.value >= 1 && expr.value <= p.values.length) {
          return p.values[expr.value - 1];
        }
        if (expr.type === 'COL' && !expr.table && Object.hasOwn(p.aliases, expr.name.toLowerCase())) {
          return p.aliases[expr.name.toLowerCase()];
        }
        return evalExpr(expr, p.rep, db, outerRows, usesAgg || node.groupBy ? p.gRows : null);
      });
    }

    // LIMIT / OFFSET
    if (node.limit !== null) {
      const lim = Math.max(0, Math.floor(Number(evalExpr(node.limit, makeRow([]), db, outerRows, null)) || 0));
      const off = node.offset !== null ? Math.max(0, Math.floor(Number(evalExpr(node.offset, makeRow([]), db, outerRows, null)) || 0)) : 0;
      projected = projected.slice(off, off + lim);
    }

    return { columns: outCols, rows: projected.map(p => p.values) };
  }

  function execStatement(stmt, db) {
    if (stmt.type === 'SELECT' || stmt.type === 'SETOP' || stmt.type === 'WRAP') {
      const res = evalQuery(stmt, db, []);
      return { kind: 'SELECT', columns: res.columns, rows: res.rows, affected: res.rows.length, message: '' };
    }
    if (stmt.type === 'INSERT') {
      const key = findTableKey(db.tables, stmt.table);
      if (!key) throw new SqlError('Table "' + stmt.table + '" does not exist', 'UNKNOWN_TABLE');
      const tbl = db.tables[key];
      const targetCols = stmt.columns
        ? stmt.columns.map(c => {
            const match = tbl.columns.find(tc => tc.name.toLowerCase() === c.toLowerCase());
            if (!match) throw new SqlError('Unknown column "' + c + '" in table "' + tbl.name + '"', 'UNKNOWN_COLUMN');
            return match.name;
          })
        : tbl.columns.map(c => c.name);
      const dataRows = stmt.values
        ? stmt.values.map(exprList => exprList.map(ex => evalExpr(ex, makeRow([]), db, [], null)))
        : evalQuery(stmt.select, db, []).rows;

      let nextId = tbl.rows.reduce((m, r) => (typeof r.id === 'number' && r.id > m ? r.id : m), 0) + 1;
      const hasIdCol = tbl.columns.some(c => c.name === 'id');
      for (const vals of dataRows) {
        if (vals.length !== targetCols.length) {
          throw new SqlError('Column count (' + targetCols.length + ') does not match value count (' + vals.length + ')', 'INSERT_MISMATCH');
        }
        const obj = {};
        for (const c of tbl.columns) obj[c.name] = null;
        targetCols.forEach((c, idx) => { obj[c] = vals[idx]; });
        if (hasIdCol && obj.id === null && !targetCols.includes('id')) {
          obj.id = nextId++;
        }
        tbl.rows.push(obj);
      }
      return { kind: 'DML', columns: [], rows: [], affected: dataRows.length, message: 'Inserted ' + dataRows.length + ' row(s) into ' + tbl.name };
    }
    if (stmt.type === 'UPDATE') {
      const key = findTableKey(db.tables, stmt.table);
      if (!key) throw new SqlError('Table "' + stmt.table + '" does not exist', 'UNKNOWN_TABLE');
      const tbl = db.tables[key];
      let affected = 0;
      for (const r of tbl.rows) {
        const wrapped = makeRow([{ alias: stmt.alias, name: tbl.name, data: r }]);
        if (!stmt.where || toBool(evalExpr(stmt.where, wrapped, db, [], null))) {
          for (const s of stmt.sets) {
            const match = tbl.columns.find(tc => tc.name.toLowerCase() === s.col.toLowerCase());
            if (!match) throw new SqlError('Unknown column "' + s.col + '" in table "' + tbl.name + '"', 'UNKNOWN_COLUMN');
            r[match.name] = evalExpr(s.expr, wrapped, db, [], null);
          }
          affected++;
        }
      }
      return { kind: 'DML', columns: [], rows: [], affected, message: 'Updated ' + affected + ' row(s) in ' + tbl.name };
    }
    if (stmt.type === 'DELETE') {
      const key = findTableKey(db.tables, stmt.table);
      if (!key) throw new SqlError('Table "' + stmt.table + '" does not exist', 'UNKNOWN_TABLE');
      const tbl = db.tables[key];
      const before = tbl.rows.length;
      tbl.rows = stmt.where
        ? tbl.rows.filter(r => !toBool(evalExpr(stmt.where, makeRow([{ alias: stmt.alias, name: tbl.name, data: r }]), db, [], null)))
        : [];
      const affected = before - tbl.rows.length;
      return { kind: 'DML', columns: [], rows: [], affected, message: 'Deleted ' + affected + ' row(s) from ' + tbl.name };
    }
    if (stmt.type === 'CREATE_TABLE') {
      const existing = findTableKey(db.tables, stmt.table);
      if (existing) {
        if (stmt.ifNotExists) return { kind: 'DDL', columns: [], rows: [], affected: 0, message: 'Table ' + existing + ' already exists' };
        throw new SqlError('Table "' + stmt.table + '" already exists', 'TABLE_EXISTS');
      }
      db.tables[stmt.table] = {
        name: stmt.table,
        columns: stmt.columns.length ? stmt.columns : [{ name: 'id', type: 'INTEGER', pk: true }],
        rows: []
      };
      return { kind: 'DDL', columns: [], rows: [], affected: 0, message: 'Created table ' + stmt.table };
    }
    if (stmt.type === 'DROP_TABLE') {
      const existing = findTableKey(db.tables, stmt.table);
      if (!existing) {
        if (stmt.ifExists) return { kind: 'DDL', columns: [], rows: [], affected: 0, message: 'Table ' + stmt.table + ' does not exist' };
        throw new SqlError('Table "' + stmt.table + '" does not exist', 'UNKNOWN_TABLE');
      }
      delete db.tables[existing];
      return { kind: 'DDL', columns: [], rows: [], affected: 0, message: 'Dropped table ' + existing };
    }
    throw new SqlError('Unsupported statement', 'SYNTAX');
  }

  function run(sql, db) {
    const start = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const cleaned = String(sql || '').trim();
    if (!cleaned) {
      throw new SqlError('Enter a SQL query before running.', 'EMPTY');
    }
    const tokens = tokenize(cleaned);
    if (!tokens.length) {
      throw new SqlError('Enter a SQL query before running.', 'EMPTY');
    }
    const stmts = Parser(tokens).parseStatements();
    if (!stmts.length) throw new SqlError('Enter a SQL query before running.', 'EMPTY');

    let last = null;
    const messages = [];
    for (const stmt of stmts) {
      last = execStatement(stmt, db);
      if (last.message) messages.push(last.message);
    }
    const elapsed = Math.round((((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - start) * 100) / 100;
    return {
      kind: last.kind,
      columns: last.columns,
      rows: last.rows,
      affected: last.affected,
      messages,
      elapsedMs: elapsed,
      statements: stmts.length
    };
  }

  function normCell(v) {
    if (v === null || v === undefined) return 'NULL';
    if (typeof v === 'boolean') return 'N:' + (v ? 1 : 0);
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return 'NULL';
      return 'N:' + (Math.abs(v) < 1e-9 ? '0' : v.toFixed(6).replace(/\.?0+$/, ''));
    }
    const s = String(v);
    if (/^-?\d+(\.\d+)?$/.test(s.trim())) {
      const n = Number(s);
      if (Number.isFinite(n)) return 'N:' + (Math.abs(n) < 1e-9 ? '0' : n.toFixed(6).replace(/\.?0+$/, ''));
    }
    return 'S:' + s;
  }

  function compareResults(actual, expected, opts = {}) {
    if (actual.columns.length !== expected.columns.length) {
      return {
        pass: false,
        reason: 'col_count',
        detail: { got: actual.columns.length, want: expected.columns.length }
      };
    }
    if (opts.checkColNames) {
      const aNames = actual.columns.map(c => c.toLowerCase());
      const eNames = expected.columns.map(c => c.toLowerCase());
      if (aNames.join('|') !== eNames.join('|')) {
        return { pass: false, reason: 'col_names', detail: { got: actual.columns, want: expected.columns } };
      }
    }
    if (actual.rows.length !== expected.rows.length) {
      return {
        pass: false,
        reason: 'row_count',
        detail: { got: actual.rows.length, want: expected.rows.length }
      };
    }
    const fmt = row => row.map(normCell).join('\u0001');
    if (opts.checkOrder) {
      for (let i = 0; i < actual.rows.length; i++) {
        if (fmt(actual.rows[i]) !== fmt(expected.rows[i])) {
          return { pass: false, reason: 'order_or_value', detail: { row: i + 1 } };
        }
      }
      return { pass: true, reason: 'ok' };
    }
    const aSorted = actual.rows.map(fmt).sort();
    const eSorted = expected.rows.map(fmt).sort();
    for (let i = 0; i < aSorted.length; i++) {
      if (aSorted[i] !== eSorted[i]) {
        return { pass: false, reason: 'value_mismatch', detail: { row: i + 1 } };
      }
    }
    return { pass: true, reason: 'ok' };
  }

  function grade(userSql, challenge, baseDb) {
    const expDb = cloneDb(baseDb);
    const usrDb = cloneDb(baseDb);
    let expected;
    if (challenge.verifySql) {
      run(challenge.solution, expDb);
      expected = run(challenge.verifySql, expDb);
    } else {
      expected = run(challenge.solution, expDb);
    }

    let userRun;
    try {
      userRun = run(userSql, usrDb);
    } catch (err) {
      return { pass: false, error: err, expected };
    }

    let actual = userRun;
    if (challenge.verifySql) {
      actual = run(challenge.verifySql, usrDb);
    }
    const cmp = compareResults(actual, expected, {
      checkOrder: Boolean(challenge.checkOrder),
      checkColNames: Boolean(challenge.checkColNames)
    });
    return {
      pass: cmp.pass,
      reason: cmp.reason,
      detail: cmp.detail,
      actual,
      userRun,
      expected,
      elapsedMs: userRun.elapsedMs
    };
  }

  function formatSql(sql) {
    const s = String(sql || '').trim().replace(/\s+/g, ' ');
    if (!s) return '';
    const clauses = [
      'WITH', 'SELECT', 'FROM', 'INNER JOIN', 'LEFT OUTER JOIN', 'LEFT JOIN',
      'RIGHT OUTER JOIN', 'RIGHT JOIN', 'FULL OUTER JOIN', 'FULL JOIN', 'CROSS JOIN',
      'JOIN', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT', 'OFFSET',
      'UNION ALL', 'UNION', 'INTERSECT', 'EXCEPT', 'VALUES', 'SET'
    ];
    let out = s;
    for (const kw of clauses) {
      const re = new RegExp('\\s+(?=' + kw.replace(/ /g, '\\s+') + '\\b)', 'gi');
      out = out.replace(re, '\n');
    }
    // Keep inline subqueries tidy when inside parens with simple indent
    return out.split('\n').map(line => line.trim()).filter(Boolean).join('\n');
  }

  const api = { SqlError, tokenize, run, cloneDb, grade, formatSql, compareResults };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SqlEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
