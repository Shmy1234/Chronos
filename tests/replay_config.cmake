file(WRITE "${CMAKE_CURRENT_BINARY_DIR}/probe.txt" "2 0 7\n100 5\n99 3\n101 2\n102 6\n")
execute_process(COMMAND "${REPLAY}" bench
    INPUT_FILE "${CMAKE_CURRENT_BINARY_DIR}/probe.txt"
    RESULT_VARIABLE status OUTPUT_VARIABLE report ERROR_VARIABLE reason
    OUTPUT_STRIP_TRAILING_WHITESPACE ERROR_STRIP_TRAILING_WHITESPACE)
if(RELEASE)
    if(NOT status EQUAL 0 OR NOT report MATCHES "market n 5 p99_ns [0-9]+$")
        message(FATAL_ERROR "Release benchmark failed ${status} ${reason}")
    endif()
elseif(NOT status STREQUAL "1" OR NOT reason STREQUAL "benchmark requires Release"
       OR NOT report MATCHES "metrics$")
    message(FATAL_ERROR "Expected Release refusal, got ${status} ${reason}")
endif()
