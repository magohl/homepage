import Block from "components/services/widget/block";
import Container from "components/services/widget/container";
import { useTranslation } from "next-i18next";

import useWidgetAPI from "utils/proxy/use-widget-api";

export default function Component({ service }) {
  const { t } = useTranslation();

  const { widget } = service;

  const { data: blockyData, error: blockyError } = useWidgetAPI(widget);

  if (blockyError) {
    return <Container service={service} error={blockyError} />;
  }

  if (!widget.fields) {
    widget.fields = ["queries", "blocked", "cacheHitRate"];
  }

  if (!blockyData) {
    return (
      <Container service={service}>
        <Block label="blocky.queries" />
        <Block label="blocky.blocked" />
        <Block label="blocky.blockedPercent" />
        <Block label="blocky.cacheHitRate" />
        <Block label="blocky.denylist" />
        <Block label="blocky.status" />
        <Block label="blocky.autoEnable" />
      </Container>
    );
  }

  const { queryTotal, blocked, cacheHits, cacheMisses, denylistEntries, enabled, autoEnableInSec } = blockyData;
  const total = cacheHits + cacheMisses;
  const cacheHitRate = total > 0 ? (cacheHits / total) * 100 : 0;
  const blockedPercent = queryTotal > 0 ? (blocked / queryTotal) * 100 : 0;
  const statusValue = enabled ? t("blocky.enabled") : t("blocky.disabled");
  const autoEnableValue = autoEnableInSec > 0 ? `${t("common.number", { value: Math.round(autoEnableInSec) })}s` : "-";

  let blockedValue = t("common.number", { value: Math.round(blocked) });
  if (!widget.fields.includes("blockedPercent")) {
    blockedValue += ` (${t("common.percent", { value: blockedPercent.toPrecision(3) })})`;
  }

  return (
    <Container service={service}>
      <Block label="blocky.queries" value={t("common.number", { value: Math.round(queryTotal) })} />
      <Block label="blocky.blocked" value={blockedValue} />
      <Block label="blocky.blockedPercent" value={t("common.percent", { value: blockedPercent.toPrecision(3) })} />
      <Block label="blocky.cacheHitRate" value={t("common.percent", { value: cacheHitRate.toPrecision(3) })} />
      <Block label="blocky.denylist" value={t("common.number", { value: Math.round(denylistEntries) })} />
      <Block label="blocky.status" value={statusValue} />
      <Block label="blocky.autoEnable" value={autoEnableValue} />
    </Container>
  );
}
