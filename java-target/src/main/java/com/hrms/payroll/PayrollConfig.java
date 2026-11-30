package com.hrms.payroll;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(PayrollProperties.class)
class PayrollConfig {
}
