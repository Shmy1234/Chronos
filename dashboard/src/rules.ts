export const rules = {
  optimistic:
    "Zero latency. A trade at your price or better can fill your quote.",
  realistic:
    "Arrive after 100 us. Fill behind earlier orders; cancellations ahead can help.",
  pessimistic:
    "Arrive after 500 us. Trade volume must clear the initial queue; cancellations never help.",
};
