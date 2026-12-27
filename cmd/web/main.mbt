///|
// Browser-only bridge: all manuscript rules stay in the shared MoonBit library.
extern "js" fn register_audit(
  callback : (String, Int32, Int32, Int32, Int32, Bool) -> String,
) -> Unit =
  #| callback => { globalThis.MoonDraftCheck = Object.freeze({ audit: callback }); }

///|
fn main {
  register_audit(fn(text, start, end, min_han, repeat_min, short_style) {
    if short_style {
      @draft.audit_short_json(text, start, end, min_han, repeat_min)
    } else {
      @draft.audit_range_json(text, start, end, min_han, repeat_min)
    }
  })
}
