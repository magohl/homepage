// @vitest-environment jsdom

import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "test-utils/render-with-providers";

const { useWidgetAPI } = vi.hoisted(() => ({
  useWidgetAPI: vi.fn(),
}));

vi.mock("utils/proxy/use-widget-api", () => ({
  default: useWidgetAPI,
}));

import Component from "./component";

const mockData = {
  enabled: true,
  autoEnableInSec: 0,
  queryTotal: 1000,
  blocked: 200,
  cacheHits: 600,
  cacheMisses: 200,
  denylistEntries: 98765,
};

describe("widgets/blocky/component", () => {
  it("renders error UI when widget API errors", () => {
    useWidgetAPI.mockReturnValue({ data: undefined, error: { message: "nope" } });

    renderWithProviders(<Component service={{ widget: { type: "blocky", url: "http://x" } }} />, {
      settings: { hideErrors: false },
    });

    expect(screen.getAllByText(/widget\.api_error/i).length).toBeGreaterThan(0);
  });

  it("renders placeholders while loading with default 3 visible blocks", () => {
    useWidgetAPI.mockReturnValue({ data: undefined, error: undefined });

    const { container } = renderWithProviders(<Component service={{ widget: { type: "blocky", url: "http://x" } }} />, {
      settings: { hideErrors: false },
    });

    expect(container.querySelectorAll(".service-block")).toHaveLength(3);
    expect(screen.getByText("blocky.queries")).toBeInTheDocument();
    expect(screen.getByText("blocky.blocked")).toBeInTheDocument();
    expect(screen.getByText("blocky.cacheHitRate")).toBeInTheDocument();
    expect(screen.getAllByText("-")).toHaveLength(3);
  });

  it("renders stats with default fields, appending percent to blocked", () => {
    useWidgetAPI.mockReturnValue({ data: mockData, error: undefined });

    const { container } = renderWithProviders(<Component service={{ widget: { type: "blocky", url: "http://x" } }} />, {
      settings: { hideErrors: false },
    });

    expect(container.querySelectorAll(".service-block")).toHaveLength(3);
    expect(screen.getByText("1000")).toBeInTheDocument();
    // 200/1000 = 20%, toPrecision(3) = "20.0" — appended to blocked count
    expect(screen.getByText("200 (20.0)")).toBeInTheDocument();
    // 600 hits / (600 + 200) total = 75%, toPrecision(3) = "75.0"
    expect(screen.getByText("75.0")).toBeInTheDocument();
  });

  it("renders blockedPercent as its own block when configured", () => {
    useWidgetAPI.mockReturnValue({ data: mockData, error: undefined });

    const { container } = renderWithProviders(
      <Component
        service={{
          widget: {
            type: "blocky",
            url: "http://x",
            fields: ["queries", "blocked", "blockedPercent", "cacheHitRate", "status"],
          },
        }}
      />,
      { settings: { hideErrors: false } },
    );

    expect(container.querySelectorAll(".service-block")).toHaveLength(5);
    expect(screen.getByText("200")).toBeInTheDocument(); // blocked without percent appended
    expect(screen.getByText("20.0")).toBeInTheDocument(); // blockedPercent as own block
  });

  it("renders all fields when explicitly configured", () => {
    useWidgetAPI.mockReturnValue({
      data: { ...mockData, enabled: false, autoEnableInSec: 300 },
      error: undefined,
    });

    const { container } = renderWithProviders(
      <Component
        service={{
          widget: {
            type: "blocky",
            url: "http://x",
            fields: ["queries", "blocked", "cacheHitRate", "denylist", "status", "autoEnable"],
          },
        }}
      />,
      { settings: { hideErrors: false } },
    );

    expect(container.querySelectorAll(".service-block")).toHaveLength(6);
    expect(screen.getByText("98765")).toBeInTheDocument();
    expect(screen.getByText("blocky.disabled")).toBeInTheDocument();
    expect(screen.getByText("300s")).toBeInTheDocument();
  });
});
