package com.sustainability.user;

import com.sustainability.user.entity.Role;
import com.sustainability.user.entity.RoleConverter;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class RoleConverterTest {

    private final RoleConverter converter = new RoleConverter();

    @Test
    @DisplayName("Normalizes lowercase and padded database role values edited manually")
    void convertsCaseInsensitiveDatabaseValues() {
        assertThat(converter.convertToEntityAttribute("ADMIN")).isEqualTo(Role.ADMIN);
        assertThat(converter.convertToEntityAttribute("admin")).isEqualTo(Role.ADMIN);
        assertThat(converter.convertToEntityAttribute("  Admin  ")).isEqualTo(Role.ADMIN);
        assertThat(converter.convertToEntityAttribute("user")).isEqualTo(Role.USER);
        assertThat(converter.convertToEntityAttribute(null)).isEqualTo(Role.USER);
        assertThat(converter.convertToEntityAttribute("   ")).isEqualTo(Role.USER);
    }

    @Test
    @DisplayName("Throws clear exception on unsupported database role string")
    void rejectsUnknownDatabaseRole() {
        assertThatThrownBy(() -> converter.convertToEntityAttribute("SUPERUSER"))
            .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("Persists uppercase enum name to database")
    void convertsToDatabaseColumn() {
        assertThat(converter.convertToDatabaseColumn(Role.ADMIN)).isEqualTo("ADMIN");
        assertThat(converter.convertToDatabaseColumn(Role.USER)).isEqualTo("USER");
        assertThat(converter.convertToDatabaseColumn(null)).isEqualTo("USER");
    }
}

