# AGENTS.md

## No defaults

Defaults are the devil. Do not give code hidden default values.

- A function, module or component must not pick a starting value, a fallback or a mode for the caller. The caller must pass it.
- Required inputs have no default: no default look, no default palette, no default label, no default save key, no default on/off switch. A caller that wants no value passes `null` or a stated choice.
- Do not write fallbacks like `value || fallback` or `palettes[i] || palettes[0]`. Check the input and throw a clear error, or make the caller pass the value.
- Options are explicit. Every option is required, and unknown options are rejected. Missing options fail with a clear error.
- An explicitly named preset or constant is not a default. For example, `"custom"` in the avatar preset list is a named look the caller can ask for.
- Tests must check that missing or bad inputs fail, not pass.
