package com.hrms;

import com.hrms.employee.EmployeeRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles({"seed", "it"})
@Import(TestcontainersConfig.class)
class HrmsApplicationTests {

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EmployeeRepository employees;

    @Test
    void flywayCreatesLegacySchemaAndSeedData() {
        Integer tables = jdbc.queryForObject(
            "select count(*) from information_schema.tables where table_schema = 'hrms' and table_name <> 'flyway_schema_history'",
            Integer.class);
        assertThat(tables).isEqualTo(31); // 30 legacy tables + user_credentials
        assertThat(employees.count()).isEqualTo(24);
    }
}
