# HEVC Variant Checker

Static page for checking HEVC / H.265 WebCodecs support in the current browser.

It is based on the HEVC section of the WebCodecs Fundamentals codec support table:

- https://webcodecsfundamentals.org/datasets/codec-support-table/#hevc-h265

## Run

Serve the directory over `localhost` so the browser gets a secure-enough context for WebCodecs:

```bash
python3 -m http.server 8080
```

Then open:

```text
http://localhost:8080
```

## What it checks

- Matrix sweep across the reference-derived HEVC variant set
- `HTMLMediaElement.canPlayType()`
- `MediaSource.isTypeSupported()`
- `MediaCapabilities.decodingInfo()`
- `VideoDecoder.isConfigSupported()`

## Reference-derived rules

- Sample entry: `hev1` or `hvc1`
- Profile groups: `1.6` and `2.4`
- Tier: `L` always valid, `H` only for level `120` and above
- Constraint flags: fixed to `B0`

That produces the same `84` HEVC variants listed in the reference family page.
