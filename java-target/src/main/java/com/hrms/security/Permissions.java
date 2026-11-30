package com.hrms.security;

import java.util.List;

/**
 * PKG_SECURITY.has_permission (BR-SEC-012/013): grade id ≥ 8 → everything; ≥ 5 → VIEW everywhere;
 * everyone → LEAVE CREATE/VIEW and EMPLOYEE VIEW.
 */
public final class Permissions {

    public static final List<String> MODULES = List.of("EMPLOYEE", "LEAVE", "PAYROLL", "PERFORMANCE", "REPORTS", "ADMIN");
    public static final List<String> ACTIONS = List.of("VIEW", "CREATE", "EDIT", "APPROVE", "DELETE");

    private Permissions() {
    }

    public static boolean has(int gradeId, String module, String action) {
        if (gradeId >= 8) {
            return true;
        }
        if (gradeId >= 5 && action.equals("VIEW")) {
            return true;
        }
        if (module.equals("LEAVE") && (action.equals("CREATE") || action.equals("VIEW"))) {
            return true;
        }
        return module.equals("EMPLOYEE") && action.equals("VIEW");
    }

    public static List<String> forGrade(int gradeId) {
        return MODULES.stream()
            .flatMap(m -> ACTIONS.stream().filter(a -> has(gradeId, m, a)).map(a -> m + ":" + a))
            .toList();
    }
}
