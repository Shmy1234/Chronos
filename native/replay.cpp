#include "book.hpp"
#include <algorithm>
#include <chrono>
#include <ctime>
#include <iostream>
#include <stdexcept>
#include <string_view>
#ifdef _WIN32
#define NOMINMAX
#include <windows.h>
#endif

namespace {
using namespace chronos;
using Clock = std::chrono::steady_clock;
using Samples = std::vector<Integer>;

Integer elapsed(Clock::time_point start) {
    return std::chrono::duration_cast<std::chrono::nanoseconds>(Clock::now() - start).count();
}

double cpu_ns() {
#ifdef _WIN32
    FILETIME creation{}, exit_time{}, kernel{}, user{};
    if (!GetProcessTimes(GetCurrentProcess(), &creation, &exit_time, &kernel, &user))
        throw std::runtime_error("process timing unavailable");
    auto ticks = [](FILETIME t) {
        return static_cast<double>(t.dwHighDateTime) * 4294967296.0 + t.dwLowDateTime;
    };
    return (ticks(kernel) + ticks(user)) * 100.0;
#else
    const auto ticks = std::clock();
    if (ticks == -1) throw std::runtime_error("process timing unavailable");
    return static_cast<double>(ticks) * 1e9 / CLOCKS_PER_SEC;
#endif
}

struct Frame {
    Integer count;
    int maker;
    Integer size;
    Depth orders;
};

std::vector<Frame> read_frames() {
    std::vector<Frame> frames;
    while (std::cin >> std::ws && !std::cin.eof()) {
        Frame frame{};
        if (!(std::cin >> frame.count >> frame.maker >> frame.size) ||
            frame.count < 2 || frame.count > 20 || frame.maker < 0 || frame.maker > 1 ||
            frame.size < 1) throw std::runtime_error("invalid frame");
        frame.orders.resize(static_cast<std::size_t>(2 * frame.count));
        for (auto& [price, qty] : frame.orders)
            if (!(std::cin >> price >> qty)) throw std::runtime_error("invalid order");
        frames.push_back(std::move(frame));
    }
    if (frames.empty()) throw std::runtime_error("empty tape");
    return frames;
}

void print_depth(const Book& book, Integer count) {
    for (int side : {0, 1})
        for (auto [price, qty] : book.depth(side, count))
            std::cout << "depth " << side << ' ' << price << ' ' << qty << '\n';
}

void populate(Book& book, const Frame& frame, Samples* samples) {
    Integer id = 0;
    for (auto [price, qty] : frame.orders) {
        const auto start = samples ? Clock::now() : Clock::time_point{};
        const auto outcome = book.submit(id, id >= frame.count, price, qty, 0);
        if (samples) samples->push_back(elapsed(start));
        if (outcome.first || !outcome.second.empty()) throw std::runtime_error("invalid rest");
        ++id;
    }
}

void check(const Frame& frame, Samples* rests, Samples* matches) {
    Book book(2 * frame.count + 1, frame.count);
    populate(book, frame, rests);
    if (!matches) print_depth(book, frame.count);
    const auto start = Clock::now();
    const auto result = book.submit(2 * frame.count, 1 - frame.maker, 0, frame.size, 2);
    if (matches) matches->push_back(elapsed(start));
    if (result.first) throw std::runtime_error("market order rejected");
    if (matches) return;
    for (auto [price, qty, id, seq, side] : result.second)
        std::cout << "fill " << price << ' ' << qty << ' ' << id << ' ' << seq << ' ' << side << '\n';
    print_depth(book, frame.count);
    std::cout << "end\n";
}

void replay(const std::vector<Frame>& frames) {
    for (const auto& frame : frames) {
        Book book(2 * frame.count + 1, frame.count);
        populate(book, frame, nullptr);
    }
}

void report(std::string_view name, Samples& times) {
    std::sort(times.begin(), times.end());
    std::cout << name << " n " << times.size() << " p99_ns "
              << times[(99 * times.size() - 1) / 100] << '\n';
}

void benchmark(const std::vector<Frame>& frames) {
    constexpr int passes = 50;
    std::size_t events = 0;
    for (const auto& frame : frames) events += frame.orders.size();
    replay(frames);
    for (int run = 1; run <= 7; ++run) {
        const auto cpu = cpu_ns();
        const auto start = Clock::now();
        for (int i = 0; i < passes; ++i) replay(frames);
        const auto wall = elapsed(start);
        const auto used = cpu_ns() - cpu;
        const double count = static_cast<double>(passes * events);
        std::cout << "run " << run << " wall_ns/event " << static_cast<double>(wall) / count
                  << " cpu_ns/event " << used / count << '\n';
    }
    Samples rests, matches;
    rests.reserve(events * 5);
    matches.reserve(frames.size() * 5);
    for (int i = 0; i < 5; ++i)
        for (const auto& frame : frames) check(frame, &rests, &matches);
    report("rest", rests);
    report("market", matches);
}
}

int main(int argc, char** argv) try {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);
    const auto frames = read_frames();
    for (const auto& frame : frames) check(frame, nullptr, nullptr);
    std::cout << "metrics\n" << std::flush;
    if (argc == 2 && std::string_view(argv[1]) == "check") return 0;
#ifndef CHRONOS_RELEASE
    throw std::runtime_error("benchmark requires Release");
#endif
    benchmark(frames);
} catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
}
