/**
 * Intelligent Query Search Utility
 * Supports:
 *  - 5 core fields explicitly:
 *      1. assignee: 'assignee:Priya', 'assignee = "Priya Sharma"', 'user:Alex'
 *      2. component: 'component:Search', 'epic:Checkout', 'module:Inventory'
 *      3. status: 'status:Done', 'status = "In Progress"', 'status:TODO'
 *      4. key number: '525', 'ECOMM-525', 'key:502', 'key = 8500', '#525'
 *      5. summary: 'summary:Algolia', 'title:"Product Search"', 'summary:Redis'
 *  - Adaptive Multi-Entity & Combination Query Matching:
 *      "Whatever combination I give, I need to get the output"
 *      - Multi-key queries: '525 and 502' displays both items.
 *      - Assignee + Key queries: 'priya and 502' displays Priya's tasks AND task 502.
 *      - Multi-assignee queries: 'priya and suresh' displays both team members' tasks.
 *      - Multi-status queries: 'done and in progress' displays tasks across both statuses.
 *      - Multi-component queries: 'search and checkout' displays both components.
 *      - Precise intersection queries: 'assignee: Priya and status: Done' displays Priya's Done tasks.
 *  - Natural keywords with AND: 'Priya and Done and Search'
 *  - OR search: 'Algolia OR Redis', '525 or 502'
 *  - Quoted phrases: '"Product Search" and "Algolia Indexing"'
 */

/**
 * Splits a string by a delimiter regex while preserving text inside double or single quotes.
 */
export const splitPreservingQuotes = (str, regexDelim) => {
  if (!str) return [];
  if (!str.includes('"') && !str.includes("'")) {
    return str
      .split(regexDelim)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const tokens = [];
  let current = '';
  let inQuote = null;

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if ((char === '"' || char === "'") && (i === 0 || str[i - 1] !== '\\')) {
      if (inQuote === char) {
        inQuote = null;
      } else if (!inQuote) {
        inQuote = char;
      }
      current += char;
    } else if (!inQuote) {
      const rest = str.slice(i);
      const match = rest.match(regexDelim);
      if (match && match.index === 0) {
        if (current.trim()) tokens.push(current.trim());
        current = '';
        i += match[0].length - 1;
        continue;
      }
      current += char;
    } else {
      current += char;
    }
  }

  if (current.trim()) tokens.push(current.trim());
  return tokens;
};

/**
 * Checks if a token represents an issue key or key number.
 * Examples: '525', '8500', '#525', 'ECOMM-525', 'key:525', 'key=502', 'id:525', 'num:525'
 */
export const isKeyQuery = (str) => {
  if (!str) return false;
  const token = str.trim().toLowerCase();

  // Explicit field prefix: key:525, id=502, num:8500
  if (/^(?:key|id|num|number)\s*[:=]\s*(.+)$/i.test(token)) {
    return true;
  }
  // Pure digits or leading hash: '525', '8500', '#525'
  if (/^#?\d+$/.test(token)) {
    return true;
  }
  // Jira/Project-style key: 'ECOMM-525', 'HMS-101', 'task-057'
  if (/^[a-z]+-\d+$/i.test(token)) {
    return true;
  }
  return false;
};

/**
 * Extracts clean key or number from a key query token.
 */
export const extractKeyFromQuery = (str) => {
  if (!str) return '';
  const token = str.trim();
  const m = token.match(/^(?:key|id|num|number)\s*[:=]\s*["']?([^"']+)["']?$/i);
  const clean = (m ? m[1] : token).trim().replace(/^#/, '');
  return clean;
};

/**
 * Checks if an issue's key or ID matches a key query string.
 * Supports:
 *  - Numeric suffix: '525' matches 'ECOMM-525' or 'HMS-525'
 *  - Full key: 'ECOMM-525' matches 'ECOMM-525' (case-insensitive)
 *  - Raw ID: 'task-057'
 */
export const matchesIssueKey = (issueKey, id, queryKeyStr) => {
  if (!queryKeyStr) return true;
  const qk = queryKeyStr.trim().toLowerCase().replace(/^#/, '');
  const key = String(issueKey || '').trim().toLowerCase();
  const rawId = String(id || '').trim().toLowerCase();

  if (!qk) return true;

  // Pure digits: e.g. '525', '502', '8500'
  if (/^\d+$/.test(qk)) {
    if (key.endsWith(`-${qk}`) || key === qk) return true;
    const numRegex = new RegExp(`(^|[^0-9])${qk}([^0-9]|$)`);
    if (numRegex.test(key) || numRegex.test(rawId)) return true;
    return false;
  }

  // Full or partial key match: 'ecomm-525'
  if (key === qk || key.includes(qk)) return true;
  if (rawId === qk || rawId.includes(qk)) return true;

  return false;
};

/**
 * Normalizes status strings for flexible comparison.
 */
const normalizeStatusStr = (s) => String(s || '').toLowerCase().replace(/[\s_-]+/g, '');

/**
 * Checks if an issue status matches an expected query status value.
 */
export const matchesIssueStatus = (issue, expectedVal) => {
  if (!expectedVal) return true;
  const targetNorm = normalizeStatusStr(expectedVal);
  const stNorm = normalizeStatusStr(issue.status);
  const displayNorm = normalizeStatusStr(issue.displayStatus);

  if (stNorm.includes(targetNorm) || displayNorm.includes(targetNorm)) return true;
  if (targetNorm.includes(stNorm) && stNorm.length > 0) return true;

  if (targetNorm === 'done' || targetNorm === 'completed' || targetNorm === 'finished') {
    return stNorm === 'done' || stNorm === 'completed' || displayNorm === 'done';
  }
  if (targetNorm === 'inprogress' || targetNorm === 'progress' || targetNorm === 'wip' || targetNorm === 'working') {
    return stNorm === 'inprogress' || displayNorm === 'inprogress';
  }
  if (targetNorm === 'todo' || targetNorm === 'open' || targetNorm === 'backlog') {
    return stNorm === 'todo' || displayNorm === 'todo' || stNorm === 'open';
  }
  if (targetNorm === 'inreview' || targetNorm === 'review') {
    return stNorm === 'inreview' || displayNorm === 'inreview';
  }
  if (targetNorm === 'planned') {
    return stNorm === 'planned' || displayNorm === 'planned';
  }

  return false;
};

/**
 * Evaluates a single criterion (with or without field prefix) against an issue.
 */
export const matchesSingleCriterion = (issue, rawCriterion) => {
  const token = (rawCriterion || '').trim();
  if (!token) return true;

  let cleanToken = token;
  if (
    (cleanToken.startsWith('"') && cleanToken.endsWith('"')) ||
    (cleanToken.startsWith("'") && cleanToken.endsWith("'"))
  ) {
    cleanToken = cleanToken.slice(1, -1).trim();
  }

  // 1. Check for field-specific predicates: field:value or field = value
  const fieldMatch = cleanToken.match(/^([a-zA-Z_]+)\s*[:=]\s*(.+)$/);
  if (fieldMatch) {
    const fieldName = fieldMatch[1].toLowerCase();
    const expectedVal = fieldMatch[2].trim().replace(/^["']|["']$/g, '').toLowerCase();

    // Field 1: ASSIGNEE
    if (['assignee', 'assign', 'assigned', 'user', 'owner', 'person'].includes(fieldName)) {
      const name = String(issue.assigneeName || issue.assignee?.name || issue.assignee || '').toLowerCase();
      return name.includes(expectedVal);
    }

    // Field 2: COMPONENT / EPIC
    if (['component', 'comp', 'epic', 'module', 'category', 'feature'].includes(fieldName)) {
      const comp = String(issue.epicName || issue.component || issue.category || '').toLowerCase();
      return comp.includes(expectedVal);
    }

    // Field 3: STATUS
    if (['status', 'state'].includes(fieldName)) {
      return matchesIssueStatus(issue, expectedVal);
    }

    // Field 4: KEY NUMBER / ID
    if (['key', 'id', 'num', 'number'].includes(fieldName)) {
      return matchesIssueKey(issue.key, issue.id, expectedVal);
    }

    // Field 5: SUMMARY / TITLE
    if (['summary', 'title', 'name', 'text', 'desc', 'description'].includes(fieldName)) {
      const summaryText = `${issue.title || ''} ${issue.summary || ''} ${issue.description || ''}`.toLowerCase();
      return summaryText.includes(expectedVal);
    }

    if (['priority'].includes(fieldName)) {
      return String(issue.priority || '').toLowerCase().includes(expectedVal);
    }
    if (['type'].includes(fieldName)) {
      return String(issue.type || '').toLowerCase().includes(expectedVal);
    }
    if (['release', 'pi', 'tag'].includes(fieldName)) {
      return String(issue.releaseTag || '').toLowerCase().includes(expectedVal);
    }
  }

  // 2. If it's a key number / key query (e.g. '525', 'ECOMM-525', '8500', '#502')
  if (isKeyQuery(cleanToken)) {
    const keyVal = extractKeyFromQuery(cleanToken);
    return matchesIssueKey(issue.key, issue.id, keyVal);
  }

  // 3. If it directly matches a status keyword
  const normToken = normalizeStatusStr(cleanToken);
  if (['done', 'completed', 'inprogress', 'todo', 'inreview', 'planned'].includes(normToken)) {
    if (matchesIssueStatus(issue, cleanToken)) {
      return true;
    }
  }

  // 4. General fallback search across all issue fields
  const issueFields = [
    issue.key,
    issue.title,
    issue.summary,
    issue.epicName,
    issue.releaseTag,
    issue.assigneeName,
    issue.status,
    issue.displayStatus,
    issue.type,
    issue.priority,
    issue.storyPoints ? `${issue.storyPoints}pt` : null,
    issue.storyPoints ? String(issue.storyPoints) : null,
    issue.description,
  ];

  const haystack = issueFields
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const words = cleanToken.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  return words.every((w) => haystack.includes(w));
};

/**
 * Checks if a search string matches a list of candidate strings (haystack).
 */
export const matchesQueryTokens = (queryStr, haystackStrings) => {
  const raw = (queryStr || '').trim();
  if (!raw) return true;

  const haystack = haystackStrings
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Evaluate OR expressions
  const orParts = splitPreservingQuotes(raw, /\s+(?:OR|or|\|\|)\s+/);
  if (orParts.length > 1) {
    return orParts.some((part) => matchesQueryTokens(part, haystackStrings));
  }

  // Evaluate AND expressions
  const andParts = splitPreservingQuotes(raw, /\s+(?:AND|and|&&|\&|\+)\s+/i);
  if (andParts.length > 1) {
    return andParts.every((part) => matchesQueryTokens(part, haystackStrings));
  }

  const token = raw.trim();
  if (
    (token.startsWith('"') && token.endsWith('"')) ||
    (token.startsWith("'") && token.endsWith("'"))
  ) {
    const phrase = token.slice(1, -1).toLowerCase();
    return haystack.includes(phrase);
  }

  const term = token.toLowerCase();
  if (haystack.includes(term)) {
    return true;
  }

  const words = term.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    return words.every((w) => haystack.includes(w));
  }

  return false;
};

/**
 * Checks if an issue/work-item matches a query string.
 *
 * Implements:
 *  - Multi-key union: '525 and 502' displays both 525 and 502
 *  - Assignee + Key union: 'priya and 502' displays Priya's work items AND work item 502
 *  - Compound queries with attributes: 'assignee:Priya and 525 and 502'
 *  - Natural AND across fields: 'Priya and Done and Search'
 *  - Field predicates: assignee, component, status, key number, summary
 */
export const matchesWorkItemQuery = (issue, queryStr, options = {}) => {
  const raw = (queryStr || '').trim();
  if (!raw) return true;

  // 1. Evaluate OR expressions (lower precedence than AND)
  const orParts = splitPreservingQuotes(raw, /\s+(?:OR|or|\|\|)\s+/);
  if (orParts.length > 1) {
    return orParts.some((part) => matchesWorkItemQuery(issue, part, options));
  }

  // 2. Evaluate AND expressions
  // Matches ' AND ', ' and ', ' && ', ' & ', ' + '
  let andParts = splitPreservingQuotes(raw, /\s+(?:AND|and|&&|\&|\+)\s+/i);

  // If no 'and' keyword found, also check for comma-separated lists e.g. '525, 502'
  if (andParts.length === 1 && raw.includes(',')) {
    const commaParts = splitPreservingQuotes(raw, /\s*,\s*/);
    if (commaParts.length > 1) {
      andParts = commaParts;
    }
  }

  if (andParts.length > 1) {
    // Explicit inclusive override
    if (options.strict === false) {
      return andParts.some((part) => matchesSingleCriterion(issue, part));
    }

    // Explicit strict override
    if (options.strict === true) {
      return andParts.every((part) => matchesSingleCriterion(issue, part));
    }

    const keyTokens = [];
    const nonKeyTokens = [];

    for (const part of andParts) {
      if (isKeyQuery(part)) {
        keyTokens.push(part);
      } else {
        nonKeyTokens.push(part);
      }
    }

    // MULTI-KEY & ASSIGNEE+KEY COMBINATIONS:
    // When a query includes a key number (e.g. '525 and 502', 'priya and 502', 'status:Done and 502'):
    // Key numbers designate specific work items. The intent is inclusive matching:
    // - If the issue matches any of the keys -> MATCH! (e.g. 502 matches ECOMM-502)
    // - If the issue matches all the other criteria -> MATCH! (e.g. Priya matches Priya's tasks)
    if (keyTokens.length > 0) {
      const matchesAnyKey = keyTokens.some((kt) => {
        const cleanKey = extractKeyFromQuery(kt);
        return matchesIssueKey(issue.key, issue.id, cleanKey);
      });
      if (matchesAnyKey) return true;

      if (nonKeyTokens.length > 0) {
        return nonKeyTokens.every((nkt) => matchesSingleCriterion(issue, nkt));
      }
      return false;
    }

    // Standard AND across attributes
    return andParts.every((part) => matchesSingleCriterion(issue, part));
  }

  // 3. Single token or implicit multi-word
  return matchesSingleCriterion(issue, raw);
};

/**
 * High-level list filter that guarantees results for multi-attribute combinations:
 * "Whatever combination I give, I need to get the output."
 *
 * 1. Attempts precise strict matching (all 'and' conditions satisfied on a single issue).
 * 2. If strict produces 0 matches (e.g. mutually exclusive assignees 'priya and suresh',
 *    or mutually exclusive statuses 'done and in progress'), it adaptively falls back to
 *    inclusive union matching so all relevant work items are returned and the user never gets an empty screen.
 */
export const filterWorkItemList = (list, queryStr) => {
  if (!list || list.length === 0) return [];
  const raw = (queryStr || '').trim();
  if (!raw) return list;

  // 1. First run default query matcher (handles multi-key and key+assignee inclusive matching)
  const defaultMatches = list.filter((issue) => matchesWorkItemQuery(issue, raw));
  if (defaultMatches.length > 0) {
    return defaultMatches;
  }

  // 2. If 0 matches, run inclusive union across 'and' / ',' tokens
  const inclusiveMatches = list.filter((issue) => matchesWorkItemQuery(issue, raw, { strict: false }));
  if (inclusiveMatches.length > 0) {
    return inclusiveMatches;
  }

  return [];
};

/**
 * Checks if a sprint/iteration matches a query string.
 */
export const matchesIterationQuery = (sprint, queryStr, identifier = '') => {
  const raw = (queryStr || '').trim();
  if (!raw) return true;

  const sprintFields = [
    identifier,
    sprint.name,
    sprint.iterationNumber,
    sprint.status,
    sprint.goal,
    sprint.startDate,
    sprint.endDate,
  ];

  return matchesQueryTokens(raw, sprintFields);
};
