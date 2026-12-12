#include "book.hpp"
#include <algorithm>
#include <limits>

namespace chronos {
Book::Book(Integer max_orders, Integer max_levels)
    : max_orders_(max_orders), max_levels_(max_levels) {}

Outcome Book::submit(Integer id, int side, Integer price, Integer qty, int mode) {
    if (qty <= 0 || (mode != 2 && price <= 0)) return {4, {}};
    if (id < 0 || id >= max_orders_) return {3, {}};
    if (orders_.count(id)) return {2, {}};
    std::vector<Trade> trades;
    Order order{id, side, price, qty, 0};
    order.qty = match(order, mode, trades);
    int status = order.qty > 0 && mode == 0 ? rest(order) : 0;
    return {status, trades};
}

Integer Book::match(Order order, int mode, std::vector<Trade>& trades) {
    auto& opposing = levels_[1 - order.side];
    while (order.qty > 0 && !opposing.empty()) {
        auto level = order.side == 0 ? opposing.begin() : std::prev(opposing.end());
        Integer price = level->first;
        bool crosses = order.side == 0 ? price <= order.price : price >= order.price;
        if (mode != 2 && !crosses) break;
        auto& maker = orders_.at(level->second.ids_by_sequence.begin()->second);
        Integer qty = std::min(order.qty, maker.qty);
        trades.push_back({price, qty, maker.id, maker.seq, maker.side});
        order.qty -= qty;
        maker.qty -= qty;
        level->second.total -= qty;
        if (maker.qty == 0) remove(maker.id);
    }
    return order.qty;
}

int Book::rest(Order order) {
    auto& levels = levels_[order.side];
    if (qty_at(order.side, order.price) > std::numeric_limits<Integer>::max() - order.qty)
        return 4;
    if (!levels.count(order.price) && static_cast<Integer>(levels.size()) >= max_levels_)
        return 5;
    order.seq = next_seq_++;
    orders_.emplace(order.id, order);
    auto& level = levels[order.price];
    level.ids_by_sequence.emplace(order.seq, order.id);
    level.total += order.qty;
    return 0;
}

void Book::remove(Integer id) {
    Order order = orders_.at(id);
    auto& levels = levels_[order.side];
    auto& queue = levels.at(order.price);
    queue.total -= order.qty;
    queue.ids_by_sequence.erase(order.seq);
    if (queue.ids_by_sequence.empty()) levels.erase(order.price);
    orders_.erase(id);
}

int Book::cancel(Integer id) {
    if (!orders_.count(id)) return 1;
    remove(id);
    return 0;
}

Outcome Book::modify(Integer id, Integer price, Integer qty) {
    auto found = orders_.find(id);
    if (found == orders_.end()) return {1, {}};
    if (price <= 0 || qty <= 0) return {4, {}};
    auto& order = found->second;
    if (price == order.price && qty <= order.qty) {
        levels_[order.side].at(price).total -= order.qty - qty;
        order.qty = qty;
        return {0, {}};
    }
    int side = order.side;
    remove(id);
    return submit(id, side, price, qty, 0);
}

Integer Book::qty_at(int side, Integer price) const {
    const auto& levels = levels_[side];
    auto found = levels.find(price);
    if (found == levels.end()) return 0;
    return found->second.total;
}

Depth Book::depth(int side, Integer limit) const {
    Depth result;
    const auto& levels = levels_[side];
    for (const auto& [price, queue] : levels) result.emplace_back(price, queue.total);
    if (side == 0) std::reverse(result.begin(), result.end());
    if (static_cast<Integer>(result.size()) > limit) result.resize(limit);
    return result;
}

std::uint64_t Book::state_hash() const {
    std::uint64_t hash = 0xcbf29ce484222325ULL;
    auto add = [&hash](std::uint64_t value) {
        for (int byte = 0; byte < 8; ++byte) {
            hash ^= (value >> (8 * byte)) & 0xff;
            hash *= 0x100000001b3ULL;
        }
    };
    for (int side = 0; side < 2; ++side) {
        add(side);
        std::uint64_t count = 0;
        for (const auto& [price, queue] : levels_[side]) count += queue.ids_by_sequence.size();
        add(count);
        for (const auto& [price, qty] : depth(side, max_levels_)) {
            for (const auto& [seq, id] : levels_[side].at(price).ids_by_sequence) {
                add(id);
                add(price);
                add(orders_.at(id).qty);
            }
        }
    }
    return hash;
}

Integer Book::next_seq() const { return next_seq_; }
}
