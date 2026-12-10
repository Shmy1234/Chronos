#include "book.hpp"
#include <pybind11/pybind11.h>
#include <pybind11/stl.h>

PYBIND11_MODULE(_chronos_native, module) {
    pybind11::class_<chronos::Book>(module, "Book")
        .def(pybind11::init<chronos::Integer, chronos::Integer>())
        .def("submit", &chronos::Book::submit)
        .def("modify", &chronos::Book::modify)
        .def("cancel", &chronos::Book::cancel)
        .def("depth", &chronos::Book::depth)
        .def("qty_at", &chronos::Book::qty_at)
        .def("state_hash", &chronos::Book::state_hash)
        .def_property_readonly("next_seq", &chronos::Book::next_seq);
}
