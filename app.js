const PREFIXES = ["hev1", "hvc1"];

const PROFILE_GROUPS = [
  {
    id: "1.6",
    label: "1.6",
    profile: "1",
    compatibility: "6",
    description: "profile 1 / compatibility 6",
  },
  {
    id: "2.4",
    label: "2.4",
    profile: "2",
    compatibility: "4",
    description: "profile 2 / compatibility 4",
  },
];

const LEVELS = [
  { value: "30", label: "30 (level 1.0)", allowsHighTier: false },
  { value: "60", label: "60 (level 2.0)", allowsHighTier: false },
  { value: "63", label: "63 (level 2.1)", allowsHighTier: false },
  { value: "90", label: "90 (level 3.0)", allowsHighTier: false },
  { value: "93", label: "93 (level 3.1)", allowsHighTier: false },
  { value: "120", label: "120 (level 4.0)", allowsHighTier: true },
  { value: "123", label: "123 (level 4.1)", allowsHighTier: true },
  { value: "150", label: "150 (level 5.0)", allowsHighTier: true },
  { value: "153", label: "153 (level 5.1)", allowsHighTier: true },
  { value: "156", label: "156 (level 5.2)", allowsHighTier: true },
  { value: "180", label: "180 (level 6.0)", allowsHighTier: true },
  { value: "183", label: "183 (level 6.1)", allowsHighTier: true },
  { value: "186", label: "186 (level 6.2)", allowsHighTier: true },
];

const RESULT_COLUMN_LABELS = [
  "Codec",
  "Sample",
  "Profile",
  "Tier",
  "Level",
  "WebCodecs",
  "HTML video",
  "MSE",
  "Media caps",
];

const resultCache = new Map();

const elements = {
  runSweepButton: document.querySelector("#runSweepButton"),
  browserSummary: document.querySelector("#browserSummary"),
  secureContextChip: document.querySelector("#secureContextChip"),
  secureContextStatus: document.querySelector("#secureContextStatus"),
  decoderApiChip: document.querySelector("#decoderApiChip"),
  decoderApiStatus: document.querySelector("#decoderApiStatus"),
  mediaSourceApiChip: document.querySelector("#mediaSourceApiChip"),
  mediaSourceApiStatus: document.querySelector("#mediaSourceApiStatus"),
  mediaCapabilitiesApiChip: document.querySelector("#mediaCapabilitiesApiChip"),
  mediaCapabilitiesApiStatus: document.querySelector("#mediaCapabilitiesApiStatus"),
  userAgentValue: document.querySelector("#userAgentValue"),
  testedCount: document.querySelector("#testedCount"),
  decoderSupportedCount: document.querySelector("#decoderSupportedCount"),
  canPlayTypeSupportedCount: document.querySelector("#canPlayTypeSupportedCount"),
  isTypeSupportedCount: document.querySelector("#isTypeSupportedCount"),
  mediaCapabilitiesCount: document.querySelector("#mediaCapabilitiesCount"),
  resultsBody: document.querySelector("#resultsBody"),
  tierLevelFilters: document.querySelector("#tierLevelFilters"),
  selectionSummary: document.querySelector("#selectionSummary"),
  resultsPanel: document.querySelector("#resultsPanel"),
};

function init() {
  buildTierLevelFilters();
  updateSelectionSummary();
  updateRuntimeSummary();
  bindEvents();
}

function bindEvents() {
  document
    .querySelectorAll('input[name="prefixFilter"], input[name="groupFilter"]')
    .forEach((input) => {
      input.addEventListener("change", updateSelectionSummary);
    });

  elements.tierLevelFilters.addEventListener("change", updateSelectionSummary);

  elements.runSweepButton.addEventListener("click", () => {
    void runSweep();
  });
}

function buildTierLevelFilters() {
  const fragment = document.createDocumentFragment();
  buildTierLevelOptions().forEach((tierLevel) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    const text = document.createElement("span");

    input.type = "checkbox";
    input.name = "tierLevelFilter";
    input.value = tierLevel.value;
    input.checked = true;

    text.textContent = tierLevel.label.split(" / ")[0] + " " + tierLevel.value.split("|")[1];

    label.append(input, text);
    fragment.append(label);
  });

  elements.tierLevelFilters.replaceChildren(fragment);
}

function buildTierLevelOptions() {
  return LEVELS.flatMap((level) => {
    const options = [
      {
        value: `L|${level.value}`,
        label: `L / ${level.label}`,
      },
    ];

    if (level.allowsHighTier) {
      options.push({
        value: `H|${level.value}`,
        label: `H / ${level.label}`,
      });
    }

    return options;
  });
}

function buildCodecString(selection) {
  return [
    selection.prefix,
    selection.group.profile,
    selection.group.compatibility,
    `${selection.tier}${selection.level}`,
    "B0",
  ].join(".");
}

function buildStatus(status = "untested", label = "untested", detail = "Not checked yet.") {
  return { status, label, detail };
}

function buildUntestedRecord(variant) {
  return {
    ...variant,
    decoder: buildStatus(),
    canPlayType: buildStatus(),
    isTypeSupported: buildStatus(),
    mediaCapabilities: buildStatus(),
  };
}

function updateRuntimeSummary() {
  const hasDecoder = typeof window.VideoDecoder?.isConfigSupported === "function";
  const hasMediaSource = "MediaSource" in window && typeof window.MediaSource.isTypeSupported === "function";
  const hasMediaCapabilities =
    "mediaCapabilities" in navigator && typeof navigator.mediaCapabilities.decodingInfo === "function";

  elements.browserSummary.textContent = getBrowserSummary();
  setRuntimeChip(elements.secureContextChip, elements.secureContextStatus, window.isSecureContext, "OK", "No");
  setRuntimeChip(elements.decoderApiChip, elements.decoderApiStatus, hasDecoder, "OK", "Missing");
  setRuntimeChip(elements.mediaSourceApiChip, elements.mediaSourceApiStatus, hasMediaSource, "OK", "Missing");
  setRuntimeChip(
    elements.mediaCapabilitiesApiChip,
    elements.mediaCapabilitiesApiStatus,
    hasMediaCapabilities,
    "OK",
    "Missing",
  );
  elements.userAgentValue.textContent = navigator.userAgent;

  if (!window.isSecureContext) {
    setBanner("Secure context ではありません。`localhost` または `https` で開くと WebCodecs の判定が安定します。");
  } else if (!hasDecoder || !hasMediaSource || !hasMediaCapabilities) {
    setBanner("利用できない API があります。結果は一部のみになる可能性があります。");
  } else {
    setBanner("対象 API は利用可能です。Matrix 実行で 4 系統の結果を比較できます。");
  }
}

function setBanner(message) {
  return message;
}

function setRuntimeChip(chip, valueNode, isAvailable, okLabel, ngLabel) {
  chip.dataset.state = isAvailable ? "available" : "missing";
  valueNode.textContent = isAvailable ? okLabel : ngLabel;
}

function getBrowserSummary() {
  const ua = navigator.userAgent;
  const browserMatch =
    ua.match(/Edg\/([\d.]+)/) ||
    ua.match(/Chrome\/([\d.]+)/) ||
    ua.match(/Firefox\/([\d.]+)/) ||
    ua.match(/Version\/([\d.]+).*Safari\//);
  const browserName = browserMatch?.[0]?.includes("Edg/")
    ? "Edge"
    : browserMatch?.[0]?.includes("Chrome/")
      ? "Chrome"
      : browserMatch?.[0]?.includes("Firefox/")
        ? "Firefox"
        : browserMatch?.[0]?.includes("Safari")
          ? "Safari"
          : "Browser";
  const version = browserMatch?.[1]?.split(".")[0] ?? "";
  const platform =
    navigator.userAgentData?.platform ||
    (ua.includes("Mac OS X")
      ? "macOS"
      : ua.includes("Windows")
        ? "Windows"
        : ua.includes("Android")
          ? "Android"
          : ua.includes("iPhone") || ua.includes("iPad")
            ? "iOS"
            : ua.includes("Linux")
              ? "Linux"
              : navigator.platform || "");
  return [browserName, version, platform].filter(Boolean).join(" ");
}

function updateSelectionSummary() {
  const variants = generateVariantsFromFilters();
  elements.selectionSummary.textContent = `選択中: ${variants.length} variants`;
}

function generateVariantsFromFilters() {
  const prefixes = getCheckedValues("prefixFilter");
  const groups = getCheckedValues("groupFilter");
  const tierLevels = getCheckedValues("tierLevelFilter");

  const variants = [];

  prefixes.forEach((prefix) => {
    groups.forEach((groupId) => {
      const group = PROFILE_GROUPS.find((candidate) => candidate.id === groupId);
      tierLevels.forEach((tierLevelValue) => {
        const [tier, levelValue] = tierLevelValue.split("|");
        const level = LEVELS.find((candidate) => candidate.value === levelValue);

        if (!group || !level) {
          return;
        }

        variants.push({
          prefix,
          group,
          tier,
          level: level.value,
          levelLabel: level.label,
          codec: buildCodecString({
            prefix,
            group,
            tier,
            level: level.value,
          }),
        });
      });
    });
  });

  return variants.sort(compareVariants);
}

function compareVariants(left, right) {
  return (
    PREFIXES.indexOf(left.prefix) - PREFIXES.indexOf(right.prefix) ||
    PROFILE_GROUPS.findIndex((group) => group.id === left.group.id) -
      PROFILE_GROUPS.findIndex((group) => group.id === right.group.id) ||
    left.tier.localeCompare(right.tier) ||
    Number(left.level) - Number(right.level)
  );
}

function getCheckedValues(name) {
  return [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => input.value);
}

function buildDecoderConfig(variant) {
  return {
    codec: variant.codec,
    codedWidth: 1920,
    codedHeight: 1080,
  };
}

function buildContentType(variant) {
  return `video/mp4; codecs="${variant.codec}"`;
}

function buildMediaCapabilitiesConfig(variant) {
  return {
    type: "media-source",
    video: {
      contentType: buildContentType(variant),
      width: 1920,
      height: 1080,
      bitrate: 5_000_000,
      framerate: 30,
    },
  };
}

async function checkVariant(variant) {
  if (resultCache.has(variant.codec)) {
    return resultCache.get(variant.codec);
  }

  const record = buildUntestedRecord(variant);

  if (typeof window.VideoDecoder?.isConfigSupported === "function") {
    try {
      const decoderSupport = await window.VideoDecoder.isConfigSupported(buildDecoderConfig(variant));
      record.decoder = decoderSupport.supported
        ? {
            status: "supported",
            label: "supported",
            detail: "VideoDecoder.isConfigSupported() returned supported = true.",
          }
        : {
            status: "unsupported",
            label: "unsupported",
            detail: "VideoDecoder.isConfigSupported() returned supported = false.",
          };
    } catch (error) {
      record.decoder = { status: "error", label: "error", detail: error.message };
    }
  } else {
    record.decoder = { status: "unavailable", label: "n/a", detail: "VideoDecoder API is unavailable." };
  }

  try {
    const videoElement = document.createElement("video");
    const canPlayResult = videoElement.canPlayType(buildContentType(variant));
    if (canPlayResult === "probably") {
      record.canPlayType = {
        status: "supported",
        label: "probably",
        detail: 'HTMLVideoElement.canPlayType() returned "probably".',
      };
    } else if (canPlayResult === "maybe") {
      record.canPlayType = {
        status: "maybe",
        label: "maybe",
        detail: 'HTMLVideoElement.canPlayType() returned "maybe".',
      };
    } else {
      record.canPlayType = {
        status: "unsupported",
        label: "unsupported",
        detail: 'HTMLVideoElement.canPlayType() returned an empty string.',
      };
    }
  } catch (error) {
    record.canPlayType = { status: "error", label: "error", detail: error.message };
  }

  if ("MediaSource" in window && typeof window.MediaSource.isTypeSupported === "function") {
    try {
      const isSupported = window.MediaSource.isTypeSupported(buildContentType(variant));
      record.isTypeSupported = isSupported
        ? {
            status: "supported",
            label: "supported",
            detail: "MediaSource.isTypeSupported() returned true.",
          }
        : {
            status: "unsupported",
            label: "unsupported",
            detail: "MediaSource.isTypeSupported() returned false.",
          };
    } catch (error) {
      record.isTypeSupported = { status: "error", label: "error", detail: error.message };
    }
  } else {
    record.isTypeSupported = { status: "unavailable", label: "n/a", detail: "MediaSource API is unavailable." };
  }

  if ("mediaCapabilities" in navigator && typeof navigator.mediaCapabilities.decodingInfo === "function") {
    try {
      const capability = await navigator.mediaCapabilities.decodingInfo(buildMediaCapabilitiesConfig(variant));
      record.mediaCapabilities = capability.supported
        ? {
            status: "supported",
            label: "supported",
            detail: `MediaCapabilities.decodingInfo() returned supported = true, smooth = ${capability.smooth}, powerEfficient = ${capability.powerEfficient}.`,
          }
        : {
            status: "unsupported",
            label: "unsupported",
            detail: `MediaCapabilities.decodingInfo() returned supported = false, smooth = ${capability.smooth}, powerEfficient = ${capability.powerEfficient}.`,
          };
    } catch (error) {
      record.mediaCapabilities = { status: "error", label: "error", detail: error.message };
    }
  } else {
    record.mediaCapabilities = {
      status: "unavailable",
      label: "n/a",
      detail: "MediaCapabilities API is unavailable.",
    };
  }

  resultCache.set(variant.codec, record);
  return record;
}

async function runSweep() {
  const variants = generateVariantsFromFilters();

  if (variants.length === 0) {
    renderEmptyState("選択中の条件では valid variant がありません。");
    return;
  }

  setBusyState(true);
  setBanner(`${variants.length} 件の HEVC variant を matrix 実行中...`);

  try {
    const results = [];
    const batchSize = 8;

    for (let index = 0; index < variants.length; index += batchSize) {
      const batch = variants.slice(index, index + batchSize);
      const batchResults = await Promise.all(batch.map(checkVariant));
      results.push(...batchResults);
      setBanner(`${variants.length} 件をチェック中... ${Math.min(index + batchSize, variants.length)}/${variants.length}`);
    }

    renderResults(results);

    setBanner(`${variants.length} 件の matrix 実行が完了しました。`);
    flashElement(elements.resultsPanel, "is-updated");
  } finally {
    setBusyState(false);
  }
}

function renderResults(results) {
  if (results.length === 0) {
    renderEmptyState("結果がありません。");
    return;
  }

  const rows = results.map((result) => {
    const row = document.createElement("tr");

    row.innerHTML = `
      <td data-label="${RESULT_COLUMN_LABELS[0]}">${escapeHtml(result.codec)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[1]}">${escapeHtml(result.prefix)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[2]}">${escapeHtml(result.group.id)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[3]}">${escapeHtml(result.tier)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[4]}">${escapeHtml(result.levelLabel)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[5]}">${renderStatusPill(result.decoder)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[6]}">${renderStatusPill(result.canPlayType)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[7]}">${renderStatusPill(result.isTypeSupported)}</td>
      <td data-label="${RESULT_COLUMN_LABELS[8]}">${renderStatusPill(result.mediaCapabilities)}</td>
    `;

    return row;
  });

  elements.resultsBody.replaceChildren(...rows);
  updateSummaryCounts(results);
  flashElement(elements.resultsPanel, "is-updated");
}

function updateSummaryCounts(results) {
  const decoderYes = results.filter((result) => result.decoder.status === "supported").length;
  const canPlayTypeYes = results.filter(
    (result) => result.canPlayType.label === "probably" || result.canPlayType.label === "maybe",
  ).length;
  const isTypeSupportedYes = results.filter((result) => result.isTypeSupported.status === "supported").length;
  const mediaCapabilitiesYes = results.filter((result) => result.mediaCapabilities.status === "supported").length;

  elements.testedCount.textContent = String(results.length);
  elements.decoderSupportedCount.textContent = String(decoderYes);
  elements.canPlayTypeSupportedCount.textContent = String(canPlayTypeYes);
  elements.isTypeSupportedCount.textContent = String(isTypeSupportedYes);
  elements.mediaCapabilitiesCount.textContent = String(mediaCapabilitiesYes);
}

function renderEmptyState(message) {
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 9;
  cell.className = "empty-row";
  cell.textContent = message;
  row.append(cell);
  elements.resultsBody.replaceChildren(row);
  updateSummaryCounts([]);
}

function renderStatusPill(status) {
  const detail = escapeHtml(status.detail ?? status.label);
  return `<span class="status-pill status-${status.status} tooltip-target" data-tooltip="${detail}" title="${detail}">${escapeHtml(status.label)}</span>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setBusyState(isBusy) {
  elements.runSweepButton.disabled = isBusy;
}

function flashElement(element, className = "is-updated") {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

init();
