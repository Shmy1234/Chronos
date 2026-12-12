#include "book.hpp"
#include <iostream>

int main() {
    chronos::Book book(100, 16);
    if (book.submit(1, 1, 101, 5, 0).first != 0) return 1;
    if (book.submit(2, 1, 101, 5, 0).first != 0) return 2;
    auto [status, trades] = book.submit(3, 0, 101, 7, 0);
    if (status != 0 || trades.size() != 2) return 3;
    if (trades[0][2] != 1 || trades[0][1] != 5 || trades[1][1] != 2) return 4;
    if (book.qty_at(1, 101) != 3) return 5;
    if (book.modify(2, 102, 4).first != 0) return 6;
    if (book.cancel(2) != 0 || !book.depth(1, 16).empty()) return 7;
    chronos::Book crowded(1000, 1);
    for (int id = 1; id <= 500; ++id) crowded.submit(id, 1, 101, 4, 0);
    if (crowded.cancel(250) || crowded.modify(1, 101, 2).first) return 8;
    if (crowded.qty_at(1, 101) != 1994) return 9;
    if (crowded.modify(2, 101, 5).first) return 10;
    auto fills = crowded.submit(501, 0, 101, 1992, 0).second;
    if (fills.size() != 499 || fills.front()[2] != 1 || fills[1][2] != 3) return 11;
    if (fills.back()[2] != 2 || crowded.qty_at(1, 101) != 3) return 12;
    if (crowded.cancel(2) || crowded.qty_at(1, 101)) return 13;
    std::cout << "native price-time matching: PASS\n";
}
