package com.hrms.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;

/** Single source of "now" (legacy SYSDATE). {@code hrms.clock.fixed} pins it for tests and replays. */
@Configuration
public class ClockConfig {

    @Bean
    Clock clock(@Value("${hrms.clock.fixed:}") String fixed) {
        return fixed.isBlank() ? Clock.systemDefaultZone() : Clock.fixed(Instant.parse(fixed), ZoneId.of("UTC"));
    }
}
