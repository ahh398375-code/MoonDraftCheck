///|
extern "js" fn input_text() -> String =
  #| () => { const fs = require("node:fs"); const path = process.argv[2]; if (!path) throw Error("Usage: moondraft <UTF-8 manuscript.txt> [--start=N] [--end=N] [--min-han=N] [--repeat-min=N] [--short=0|1]"); if (fs.statSync(path).size > 20 * 1024 * 1024) throw Error("Input exceeds 20 MiB"); return new TextDecoder("utf-8", {fatal:true}).decode(fs.readFileSync(path)); }

///|
extern "js" fn option_int(name : String, fallback : Int32) -> Int32 =
  #| (name, fallback) => { const values = new Map(); for (const item of process.argv.slice(3)) { const m = /^--(start|end|min-han|repeat-min|short)=(\d{1,9})$/.exec(item); if (!m || values.has(m[1])) throw Error("Unknown, invalid or repeated argument: " + item); const n = Number(m[2]); if (n > (m[1] === "start" || m[1] === "end" ? 9999 : m[1] === "short" ? 1 : 1000000) || ((m[1] === "start" || m[1] === "repeat-min") && n < 1)) throw Error("Argument outside supported range: " + item); values.set(m[1], n); } return values.get(name) ?? fallback; }

///|
extern "js" fn check_range(start : Int32, end : Int32) -> Unit =
  #| (start, end) => { if (end && end < start) throw Error("--end must be at least --start"); }

///|
fn main {
  let start = option_int("start", 1)
  let end = option_int("end", 0)
  let min_han = option_int("min-han", 0)
  let repeat_min = option_int("repeat-min", 20)
  let short = option_int("short", 0)
  check_range(start, end)
  let text = input_text()
  if short == 1 {
    println(@draft.audit_short_json(text, start, end, min_han, repeat_min))
  } else {
    println(@draft.audit_range_json(text, start, end, min_han, repeat_min))
  }
}
