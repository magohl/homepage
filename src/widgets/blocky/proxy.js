import getServiceWidget from "utils/config/service-helpers";
import createLogger from "utils/logger";
import { httpProxy } from "utils/proxy/http";

const proxyName = "blockyProxyHandler";
const logger = createLogger(proxyName);

function parsePrometheusText(text) {
  const metrics = {};

  for (const line of text.toString().split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const spaceIdx = trimmed.lastIndexOf(" ");
    if (spaceIdx === -1) continue;

    const value = parseFloat(trimmed.substring(spaceIdx + 1));
    if (Number.isNaN(value)) continue;

    const metricPart = trimmed.substring(0, spaceIdx);
    const braceIdx = metricPart.indexOf("{");
    const metricName = braceIdx === -1 ? metricPart : metricPart.substring(0, braceIdx);
    const labelsStr = braceIdx === -1 ? "" : metricPart.substring(braceIdx + 1, metricPart.length - 1);

    const labels = {};
    for (const match of labelsStr.matchAll(/(\w+)="([^"]*)"/g)) {
      labels[match[1]] = match[2];
    }

    if (!metrics[metricName]) metrics[metricName] = [];
    metrics[metricName].push({ labels, value });
  }

  return metrics;
}

function sumMetric(metrics, name, labelFilter = null) {
  return (metrics[name] ?? [])
    .filter((s) => !labelFilter || Object.entries(labelFilter).every(([k, v]) => s.labels[k] === v))
    .reduce((sum, s) => sum + s.value, 0);
}

export default async function blockyProxyHandler(req, res) {
  const { group, service, index } = req.query;

  if (!group || !service) {
    logger.error("Invalid or missing service '%s' or group '%s'", service, group);
    return res.status(400).json({ error: "Invalid proxy service type" });
  }

  const widget = await getServiceWidget(group, service, index);
  if (!widget) {
    logger.error("Invalid or missing widget for service '%s' in group '%s'", service, group);
    return res.status(400).json({ error: "Invalid widget configuration" });
  }

  const baseUrl = widget.url.replace(/\/+$/, "");

  const [statusCode, , statusData] = await httpProxy(`${baseUrl}/api/blocking/status`);
  if (statusCode !== 200) {
    logger.error("Error fetching Blocky blocking status: %d", statusCode);
    return res.status(statusCode).json({ error: "Failed to fetch Blocky status" });
  }

  const blockingStatus = JSON.parse(statusData);

  let queryTotal = 0;
  let blocked = 0;
  let cacheHits = 0;
  let cacheMisses = 0;
  let denylistEntries = 0;

  const [metricsCode, , metricsData] = await httpProxy(`${baseUrl}/metrics`);
  if (metricsCode === 200) {
    const parsed = parsePrometheusText(metricsData);
    queryTotal = sumMetric(parsed, "blocky_query_total");
    blocked = sumMetric(parsed, "blocky_response_total", { response_type: "BLOCKED" });
    cacheHits = sumMetric(parsed, "blocky_cache_hits_total");
    cacheMisses = sumMetric(parsed, "blocky_cache_misses_total");
    denylistEntries = sumMetric(parsed, "blocky_denylist_cache_entries");
  } else {
    logger.debug("Blocky Prometheus metrics not available (status %d), skipping stats", metricsCode);
  }

  return res.status(200).json({
    enabled: blockingStatus.enabled,
    autoEnableInSec: blockingStatus.autoEnableInSec ?? 0,
    queryTotal,
    blocked,
    cacheHits,
    cacheMisses,
    denylistEntries,
  });
}
