package dev.aerotrace.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SearchTest {

    @Test
    void escapesWildcardsAndTrims() {
        assertThat(Search.literal("  50%_a\\b ")).isEqualTo("50\\%\\_a\\\\b");
        assertThat(Search.literal(null)).isEmpty();
    }
}
