package com.hrms.payroll;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** PKG_PAYROLL calculate_federal_tax / calculate_state_tax / calculate_fica / calculate_medicare. */
@Component
public class TaxCalculator {

    public record Bracket(BigDecimal bracketMin, BigDecimal bracketMax, BigDecimal taxRate, BigDecimal baseTax) {
    }

    private final PayrollProperties props;

    public TaxCalculator(PayrollProperties props) {
        this.props = props;
    }

    public static int periodsPerYear(String payFrequency) {
        return switch (payFrequency == null ? "" : payFrequency) {
            case "WEEKLY" -> 52;
            case "BIWEEKLY" -> 26;
            case "SEMIMONTHLY" -> 24;
            default -> 12;
        };
    }

    /** BR-PAY-012: annualise, subtract standard deduction and allowances, apply brackets, de-annualise, add extra withholding. */
    public BigDecimal federal(BigDecimal periodTaxable, String filingStatus, int allowances, BigDecimal additional,
                              int periods, List<Bracket> brackets) {
        BigDecimal deduction = props.standardDeduction().getOrDefault(filingStatus, props.standardDeduction().get("SINGLE"));
        BigDecimal taxable = periodTaxable.multiply(BigDecimal.valueOf(periods)).subtract(deduction)
            .subtract(props.allowanceAmount().multiply(BigDecimal.valueOf(allowances)));
        BigDecimal annual = BigDecimal.ZERO;
        if (taxable.signum() > 0) {
            for (Bracket b : brackets) {
                if (taxable.compareTo(b.bracketMin()) > 0 && (b.bracketMax() == null || taxable.compareTo(b.bracketMax()) <= 0)) {
                    annual = b.baseTax().add(taxable.subtract(b.bracketMin()).multiply(b.taxRate()));
                    break;
                }
            }
        }
        BigDecimal perPeriod = annual.signum() == 0 ? BigDecimal.ZERO : annual.divide(BigDecimal.valueOf(periods), 2, RoundingMode.HALF_UP);
        return perPeriod.add(additional == null ? BigDecimal.ZERO : additional);
    }

    /** BR-PAY-014: flat rate on period taxable income; unknown states use the default rate. */
    public BigDecimal state(BigDecimal periodTaxable, BigDecimal rate) {
        return round(periodTaxable.multiply(rate == null ? props.defaultStateRate() : rate));
    }

    /** BR-PAY-015: 6.2% up to the wage base, using earnings before this period. */
    public BigDecimal socialSecurity(BigDecimal gross, BigDecimal ytdBefore) {
        BigDecimal room = props.socialSecurityWageBase().subtract(ytdBefore);
        return room.signum() <= 0 ? BigDecimal.ZERO : round(gross.min(room).multiply(props.socialSecurityRate()));
    }

    /** BR-PAY-015: 1.45% plus 0.9% on wages above the threshold. */
    public BigDecimal medicare(BigDecimal gross, BigDecimal ytdBefore) {
        BigDecimal tax = round(gross.multiply(props.medicareRate()));
        BigDecimal threshold = props.medicareAdditionalThreshold();
        BigDecimal after = ytdBefore.add(gross);
        if (after.compareTo(threshold) > 0) {
            BigDecimal over = ytdBefore.compareTo(threshold) >= 0 ? gross : after.subtract(threshold);
            tax = tax.add(round(over.multiply(props.medicareAdditionalRate())));
        }
        return tax;
    }

    static BigDecimal round(BigDecimal v) {
        return v.setScale(2, RoundingMode.HALF_UP);
    }
}
