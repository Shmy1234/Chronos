import type { ModelName } from "./data";

export const rules: Record<ModelName, string> = {
  optimistic:
    "Zero latency. A trade at your price or better can fill your quote.",
  realistic:
    "Arrive after 100 us. Fill behind earlier orders; cancellations ahead can help.",
  pessimistic:
    "Arrive after 500 us. Trade volume must clear the initial queue; cancellations never help.",
};

export const queueLabels: Record<string, string> = {
  ignore: "Ignore queue",
  exact: "Arrival sequence",
  volume: "Initial queue volume",
};

export const modelHotkeys: Record<ModelName, string> = {
  optimistic: "1",
  realistic: "2",
  pessimistic: "3",
};
