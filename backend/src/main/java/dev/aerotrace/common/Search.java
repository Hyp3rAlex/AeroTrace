package dev.aerotrace.common;

public final class Search {

    private Search() {
    }

    /** Escapes LIKE wildcards so user input is always matched literally. */
    public static String literal(String input) {
        return input == null ? "" : input.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
