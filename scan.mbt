///|
// The report stores line numbers and counts rather than manuscript excerpts.
#derive(ToJson, Debug)
struct Finding {
  code : String
  line : Int32
  chapter : Int32
  detail : String
}

///|
#derive(ToJson, Debug)
struct Chapter {
  number : Int32
  line : Int32
  han : Int32
  nonspace : Int32
  paragraphs : Int32
}

///|
#derive(ToJson, Debug)
struct Report {
  schema : String
  chapters : Array[Chapter]
  findings : Array[Finding]
  han : Int32
  nonspace : Int32
  end_marker_line : Int32
}

///|
fn space(c : Char) -> Bool {
  c == ' ' ||
  c == '\t' ||
  c == '\n' ||
  c == '\r' ||
  c == '　' ||
  c == '\uFEFF' ||
  c == '\u00A0'
}

///|
fn is_han(c : Char) -> Bool {
  let n = c.to_int()
  (n >= 0x3400 && n <= 0x4DBF) ||
  (n >= 0x4E00 && n <= 0x9FFF) ||
  (n >= 0xF900 && n <= 0xFAFF) ||
  (n >= 0x20000 && n <= 0x323AF)
}

///|
fn chars(s : String) -> Array[Char] {
  let a : Array[Char] = []
  for c in s.iter() {
    a.push(c)
  }
  a
}

///|
fn digit(c : Char) -> Int32 {
  match c {
    '零' | '〇' => 0
    '一' => 1
    '二' | '两' => 2
    '三' => 3
    '四' => 4
    '五' => 5
    '六' => 6
    '七' => 7
    '八' => 8
    '九' => 9
    _ => -1
  }
}

///|
// Support Arabic/fullwidth numerals and conventional Chinese numbers up to 9999.
fn parse_num(a : Array[Char]) -> Int32 {
  if a.length() == 0 || a.length() > 8 {
    return -1
  }
  let mut n = 0
  let mut arabic = true
  for c in a {
    let v = c.to_int()
    if v >= 48 && v <= 57 {
      n = n * 10 + v - 48
    } else if v >= 0xFF10 && v <= 0xFF19 {
      n = n * 10 + v - 0xFF10
    } else {
      arabic = false
      break
    }
  }
  if arabic {
    return if n > 0 && n <= 9999 { n } else { -1 }
  }
  let mut total = 0
  let mut pending = -1
  let mut prev_unit = 10000
  let mut saw_unit = false
  let mut zero = false
  for c in a {
    let d = digit(c)
    if d >= 0 {
      if d == 0 {
        if pending >= 0 || zero || total == 0 {
          return -1
        }
        zero = true
      } else {
        if pending >= 0 {
          return -1
        }
        pending = d
        zero = false
      }
    } else {
      let unit = match c {
        '十' => 10
        '百' => 100
        '千' => 1000
        _ => -1
      }
      if unit <= 0 || unit >= prev_unit || zero {
        return -1
      }
      if pending < 0 && (saw_unit || unit != 10) {
        return -1
      }
      total += (if pending < 0 { 1 } else { pending }) * unit
      pending = -1
      prev_unit = unit
      saw_unit = true
    }
  }
  if zero {
    return -1
  }
  if pending >= 0 {
    total += pending
  }
  if total > 0 && total <= 9999 {
    total
  } else {
    -1
  }
}

///|
fn chapter_number(s : String) -> Int32 {
  let a = chars(s)
  if a.length() < 3 || a[0] != '第' {
    return -1
  }
  let ns : Array[Char] = []
  for i = 1; i < a.length() && i <= 9; i = i + 1 {
    if a[i] == '章' || a[i] == '节' {
      return parse_num(ns)
    }
    ns.push(a[i])
  }
  -1
}

///|
// Bare Arabic/fullwidth number lines are ambiguous, so only the opt-in short
// story mode accepts them. Leading whitespace always means body, not a title.
fn bare_chapter_number(a : Array[Char]) -> Int32 {
  let ns : Array[Char] = []
  let mut trailing = false
  for c in a {
    if space(c) {
      if ns.length() == 0 {
        return -1
      }
      trailing = true
    } else {
      let n = c.to_int()
      if trailing || !((n >= 48 && n <= 57) || (n >= 0xFF10 && n <= 0xFF19)) {
        return -1
      }
      ns.push(c)
    }
  }
  parse_num(ns)
}

///|
fn is_end_marker(s : String) -> Bool {
  s == "（完）" ||
  s == "（全文完）" ||
  s == "(完)" ||
  s == "(全文完)"
}

///|
fn normalize_body(line : Array[Char]) -> String {
  let b = StringBuilder()
  for c in line {
    if !space(c) {
      b.write_char(c)
    }
  }
  b.to_string()
}

///|
fn add_issue(
  a : Array[Finding],
  code : String,
  line : Int32,
  chapter : Int32,
  detail : String,
) -> Unit {
  a.push({ code, line, chapter, detail, })
}

///|
fn finish_chapter(
  chapters : Array[Chapter],
  findings : Array[Finding],
  seen : Map[String, Int32],
  number : Int32,
  line : Int32,
  han : Int32,
  nonspace : Int32,
  paragraphs : Int32,
  body : String,
  min_han : Int32,
) -> Unit {
  if number <= 0 {
    return
  }
  chapters.push({ number, line, han, nonspace, paragraphs, })
  if paragraphs == 0 {
    add_issue(findings, "EMPTY_CHAPTER", line, number, "章节没有正文")
  } else if min_han > 0 && han < min_han {
    add_issue(
      findings, "SHORT_CHAPTER", line, number, "低于用户设定的汉字数",
    )
  }
  if body.length() >= 20 {
    match seen.get(body) {
      Some(first) =>
        add_issue(
          findings,
          "DUPLICATE_CHAPTER_BODY",
          line,
          number,
          "正文与第\{first}章相同（忽略空白）",
        )
      None => seen.set(body, number)
    }
  }
}

///|
// min_han=0 disables the chapter length rule; repeat_min applies to paragraph length.
// No AI detection, network calls, source modification, or platform approval prediction.
fn audit(
  text : String,
  expected_start : Int32,
  min_han : Int32,
  repeat_min : Int32,
) -> Report {
  audit_with_style(text, expected_start, min_han, repeat_min, false)
}

///|
fn audit_with_style(
  text : String,
  expected_start : Int32,
  min_han : Int32,
  repeat_min : Int32,
  short_style : Bool,
) -> Report {
  let chapters : Array[Chapter] = []
  let findings : Array[Finding] = []
  let chapter_seen : Map[Int32, Int32] = Map([])
  let bodies : Map[String, Int32] = Map([])
  let paragraphs_seen : Map[String, Int32] = Map([])
  let mut chapter = 0
  let mut expected = expected_start
  let mut line_no = 0
  let mut chap_line = 0
  let mut han = 0
  let mut nonspace = 0
  let mut total_han = 0
  let mut total_nonspace = 0
  let mut paras = 0
  let mut body = StringBuilder()
  let mut open_quote_line = 0
  let mut end_marker_line = 0
  let mut reported_trailing = false
  for raw in text.split("\n") {
    line_no += 1
    let raw_line = raw.to_owned()
    let mut line = raw_line
    if line_no == 1 && line.has_prefix("\uFEFF") {
      line = line[1:].to_owned()
    }
    let a = chars(line)
    let normalized = normalize_body(a)
    if normalized.length() == 0 {
      continue
    }
    if is_end_marker(normalized) {
      if end_marker_line > 0 {
        add_issue(
          findings, "DUPLICATE_END_MARKER", line_no, chapter, "重复完结标记",
        )
      } else {
        end_marker_line = line_no
        if chapter == 0 {
          add_issue(
            findings, "END_MARKER_BEFORE_CHAPTER", line_no, 0, "完结标记出现在章节之前",
          )
        }
      }
      continue
    }
    if end_marker_line > 0 && !reported_trailing {
      add_issue(
        findings, "TEXT_AFTER_END", line_no, chapter, "完结标记后还有非空内容",
      )
      reported_trailing = true
    }
    let explicit_next = chapter_number(line)
    let next = if short_style && explicit_next < 0 {
      bare_chapter_number(a)
    } else {
      explicit_next
    }
    if next > 0 {
      if open_quote_line != 0 {
        add_issue(
          findings, "UNCLOSED_QUOTE", open_quote_line, chapter, "本章中文双引号未闭合",
        )
        open_quote_line = 0
      }
      finish_chapter(
        chapters,
        findings,
        bodies,
        chapter,
        chap_line,
        han,
        nonspace,
        paras,
        body.to_string(),
        min_han,
      )
      match chapter_seen.get(next) {
        Some(first_line) =>
          add_issue(
            findings,
            "DUPLICATE_NUMBER",
            line_no,
            next,
            "章号重复，首次在第\{first_line}行",
          )
        None => chapter_seen.set(next, line_no)
      }
      if next != expected {
        add_issue(
          findings,
          "CHAPTER_SEQUENCE",
          line_no,
          next,
          "预期第\{expected}章，实际第\{next}章",
        )
      }
      expected = next + 1
      chapter = next
      chap_line = line_no
      han = 0
      nonspace = 0
      paras = 0
      body = StringBuilder()
      continue
    }
    let correct_indent = a.length() >= 3 &&
      a[0] == '　' &&
      a[1] == '　' &&
      !space(a[2])
    if chapter == 0 && !(short_style && correct_indent) {
      add_issue(
        findings, "UNASSIGNED_TEXT", line_no, 0, "正文出现在首个明确章标题之前",
      )
    }
    if !correct_indent {
      add_issue(
        findings, "INDENT", line_no, chapter, "正文首行须恰好两个全角空格",
      )
    }
    paras += 1
    let mut length = 0
    for c in a {
      if is_han(c) {
        han += 1
        total_han += 1
      }
      if !space(c) {
        nonspace += 1
        total_nonspace += 1
        length += 1
      }
      if c == '“' {
        if open_quote_line != 0 {
          add_issue(
            findings, "NESTED_DOUBLE_QUOTE", line_no, chapter, "双引号内重复开启双引号；核对嵌套",
          )
        } else {
          open_quote_line = line_no
        }
      } else if c == '”' {
        if open_quote_line == 0 {
          add_issue(
            findings, "ORPHAN_QUOTE", line_no, chapter, "出现无对应开启的右双引号",
          )
        } else {
          open_quote_line = 0
        }
      }
    }
    if length >= repeat_min {
      match paragraphs_seen.get(normalized) {
        Some(first_line) =>
          add_issue(
            findings,
            "DUPLICATE_PARAGRAPH",
            line_no,
            chapter,
            "与第\{first_line}行相同（忽略空白）",
          )
        None => paragraphs_seen.set(normalized, line_no)
      }
    }
    body.write_string(normalized)
    body.write_char('\n')
  }
  if open_quote_line != 0 {
    add_issue(
      findings, "UNCLOSED_QUOTE", open_quote_line, chapter, "本章中文双引号未闭合",
    )
  }
  finish_chapter(
    chapters,
    findings,
    bodies,
    chapter,
    chap_line,
    han,
    nonspace,
    paras,
    body.to_string(),
    min_han,
  )
  if chapters.length() == 0 {
    add_issue(
      findings, "NO_CHAPTER", 1, 0, "找不到明确的第N章或第N节标题",
    )
  }
  {
    schema: "moondraft-audit/v1",
    chapters,
    findings,
    han: total_han,
    nonspace: total_nonspace,
    end_marker_line,
  }
}

///|
pub fn audit_json(
  text : String,
  expected_start : Int32,
  min_han : Int32,
  repeat_min : Int32,
) -> String {
  @json.to_json(audit(text, expected_start, min_han, repeat_min)).stringify()
}

///|
// With an expected range, missing final chapters and gaps are reported explicitly.
fn audit_range(
  text : String,
  start : Int32,
  end : Int32,
  min_han : Int32,
  repeat_min : Int32,
) -> Report {
  audit_range_with_style(text, start, end, min_han, repeat_min, false)
}

///|
fn audit_range_with_style(
  text : String,
  start : Int32,
  end : Int32,
  min_han : Int32,
  repeat_min : Int32,
  short_style : Bool,
) -> Report {
  let r = audit_with_style(text, start, min_han, repeat_min, short_style)
  if end == 0 {
    return r
  }
  if start < 1 || end < start || end > 9999 {
    add_issue(r.findings, "INVALID_RANGE", 0, 0, "起止章号超出范围")
    return r
  }
  let present : Map[Int32, Bool] = Map([])
  for ch in r.chapters {
    present.set(ch.number, true)
    if ch.number < start || ch.number > end {
      add_issue(
        r.findings,
        "OUTSIDE_RANGE",
        ch.line,
        ch.number,
        "章号不在指定范围",
      )
    }
  }
  for n = start; n <= end; n = n + 1 {
    if present.get(n) is None {
      add_issue(
        r.findings,
        "MISSING_CHAPTER",
        0,
        n,
        "指定范围内未找到本章",
      )
    }
  }
  r
}

///|
pub fn audit_range_json(
  text : String,
  start : Int32,
  end : Int32,
  min_han : Int32,
  repeat_min : Int32,
) -> String {
  @json.to_json(audit_range(text, start, end, min_han, repeat_min)).stringify()
}

///|
// Short stories may contain a correctly indented lead-in and bare-number headings.
pub fn audit_short_json(
  text : String,
  start : Int32,
  end : Int32,
  min_han : Int32,
  repeat_min : Int32,
) -> String {
  @json.to_json(
    audit_range_with_style(text, start, end, min_han, repeat_min, true),
  ).stringify()
}
