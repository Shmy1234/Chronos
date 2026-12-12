#pragma once
#include <array>
#include <cstdint>
#include <map>
#include <tuple>
#include <unordered_map>
#include <utility>
#include <vector>

namespace chronos {
using Integer = std::int64_t;
using Trade = std::array<Integer, 5>;
using Outcome = std::pair<int, std::vector<Trade>>;
using Depth = std::vector<std::pair<Integer, Integer>>;

struct Order {
    Integer id;
    int side;
    Integer price;
    Integer qty;
    Integer seq;
};

class Book {
public:
    Book(Integer max_orders, Integer max_levels);
    Outcome submit(Integer id, int side, Integer price, Integer qty, int mode);
    Outcome modify(Integer id, Integer price, Integer qty);
    int cancel(Integer id);
    Depth depth(int side, Integer limit) const;
    Integer qty_at(int side, Integer price) const;
    std::uint64_t state_hash() const;
    Integer next_seq() const;

private:
    struct Level {
        Integer total = 0;
        std::map<Integer, Integer> ids_by_sequence;
    };
    using Levels = std::map<Integer, Level>;
    Integer max_orders_;
    Integer max_levels_;
    Integer next_seq_ = 1;
    std::unordered_map<Integer, Order> orders_;
    std::array<Levels, 2> levels_;
    void remove(Integer id);
    Integer match(Order order, int mode, std::vector<Trade>& trades);
    int rest(Order order);
};
}
