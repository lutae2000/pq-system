package com.cheil.cheil_be.migration;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Properties;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Pattern;

import org.apache.commons.csv.CSVFormat;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor;
import org.springframework.core.env.StandardEnvironment;

class EngineerMasterBirthdayMigrationTest {
    private static final Path DEFAULT_INPUT = Path.of("C:/Users/cheil/마이그레이션",
            "업무중복도_자동화_20260810_쓰기_생년월일 추가.xlsx");
    private static final List<String> HEADERS =
            List.of("성명", "생년월일", "사번", "부서", "직무분야", "전문분야", "재직상태");
    private static final Pattern BIRTH_YEAR_SUFFIX = Pattern.compile("\\s*\\((\\d{4}|\\d{2})\\)$");
    private static final DateTimeFormatter BIRTHDAY = DateTimeFormatter.BASIC_ISO_DATE;

    @Test
    void exportsNewEngineersFromBirthdaySheet() throws IOException, SQLException {
        String inputOverride = System.getenv("ENGINEER_MASTER_BIRTHDAY_XLSX");
        Path input = inputOverride == null || inputOverride.isBlank() ? DEFAULT_INPUT : Path.of(inputOverride);
        var environment = new StandardEnvironment();
        ConfigDataEnvironmentPostProcessor.applyTo(environment);
        String profile = String.join("-", environment.getActiveProfiles());
        if (profile.isBlank()) {
            Assumptions.assumeTrue(false, "Set SPRING_PROFILES_ACTIVE to select the database for export");
        }
        assertThat(input).isRegularFile();

        List<SourceRow> source = readSource(input);
        assertThat(source).isNotEmpty();
        ExistingEngineers existing = readExisting(environment);
        Map<String, Set<Identity>> sourceByEmployee = new HashMap<>();
        Map<Identity, Set<String>> sourceByIdentity = new HashMap<>();
        for (SourceRow row : source) {
            if (row.issue().isEmpty() && !row.employeeNo().isEmpty()) {
                sourceByEmployee.computeIfAbsent(row.employeeNo(), ignored -> new HashSet<>()).add(row.identity());
                sourceByIdentity.computeIfAbsent(row.identity(), ignored -> new HashSet<>()).add(row.employeeNo());
            }
        }

        var uploaded = new HashSet<Identity>();
        List<List<?>> upload = new ArrayList<>();
        List<List<?>> review = new ArrayList<>();
        Map<String, Integer> counts = new TreeMap<>();
        long nextId = existing.maximumId();
        for (SourceRow row : source) {
            String status = classify(row, existing, sourceByEmployee, sourceByIdentity, uploaded);
            counts.merge(status, 1, Integer::sum);
            if (status.equals("신규 입력")) {
                nextId = Math.addExact(nextId, 1);
                upload.add(List.of(String.format(Locale.ROOT, "E%07d", nextId), row.name(), row.identity().birthday(),
                        row.employeeNo(), row.department(), row.duty(), row.specialty(),
                        row.employment().equals("퇴사") ? "Y" : "N", "migration", "migration"));
            } else if (!status.equals("사번 없음") && !status.equals("기존 등록") && !status.equals("원본 중복")) {
                review.add(List.of(row.number(), row.sourceName(), row.sourceBirthday(), row.employeeNo(), status));
            }
        }

        Path directory = input.toAbsolutePath().getParent();
        String filename = input.getFileName().toString();
        String prefix = filename.substring(0, filename.lastIndexOf('.')) + "_" + profile;
        Path uploadPath = directory.resolve(prefix + "_pq_engineer_master.csv");
        Path reviewPath = directory.resolve(prefix + "_pq_engineer_master_검토.csv");
        writeCsv(reviewPath, List.of("원본 행", "원본 성명", "원본 생년월일", "사번", "검토 사유"), review);
        writeCsv(uploadPath, List.of("engr_id", "namekor", "birthday", "employee_no", "deptname",
                "dutypart", "propart", "retireyn", "created_id", "last_changed_id"), upload);
        System.out.printf("원본 %d행, 상태별 집계 %s, 검토 %d행%n", source.size(), counts, review.size());
        System.out.println(uploadPath);
        System.out.println(reviewPath);
    }

    private static List<SourceRow> readSource(Path input) throws IOException {
        var formatter = new DataFormatter(Locale.ROOT);
        formatter.setUseCachedValuesForFormulaCells(true);
        try (var stream = Files.newInputStream(input); var workbook = WorkbookFactory.create(stream)) {
            var sheet = workbook.getSheet("생년월일");
            assertThat(sheet).as("생년월일 시트").isNotNull();
            var header = sheet.getRow(sheet.getFirstRowNum());
            assertThat(header).as("헤더 행").isNotNull();
            Map<String, Integer> columns = new HashMap<>();
            for (var cell : header) {
                String label = text(formatter.formatCellValue(cell));
                if (HEADERS.contains(label)) {
                    assertThat(columns.put(label, cell.getColumnIndex())).as("중복 헤더 %s", label).isNull();
                }
            }
            assertThat(columns.keySet()).containsAll(HEADERS);
            List<SourceRow> rows = new ArrayList<>();
            for (var row : sheet) {
                if (row.getRowNum() <= header.getRowNum()) {
                    continue;
                }
                var values = HEADERS.stream()
                        .map(label -> text(formatter.formatCellValue(row.getCell(columns.get(label)))))
                        .toList();
                if (values.stream().allMatch(String::isEmpty)) {
                    continue;
                }
                String sourceName = values.get(0);
                String sourceBirthday = values.get(1);
                var dateCell = row.getCell(columns.get("생년월일"));
                if (dateCell != null && DateUtil.isCellDateFormatted(dateCell)) {
                    var date = dateCell.getLocalDateTimeCellValue();
                    if (date != null) {
                        sourceBirthday = date.toLocalDate().format(BIRTHDAY);
                    }
                }
                var suffix = BIRTH_YEAR_SUFFIX.matcher(sourceName);
                boolean hasSuffix = suffix.find();
                String name = hasSuffix ? sourceName.substring(0, suffix.start()).strip() : sourceName;
                String birthYear = hasSuffix ? suffix.group(1) : "";
                String birthday = birthday(sourceBirthday);
                String issue = validate(name, birthday, birthYear, values.get(2), values.get(6));
                rows.add(new SourceRow(row.getRowNum() + 1, sourceName, sourceBirthday, name,
                        identity(name, birthday), values.get(2), values.get(3), values.get(4),
                        values.get(5), values.get(6), issue));
            }
            return rows;
        }
    }

    private static String validate(String name, String birthday, String birthYear, String employeeNo, String employment) {
        if (name.isEmpty() || name.contains("(") || name.contains(")")) {
            return "성명 확인";
        }
        if (birthday.isEmpty()) {
            return "생년월일 확인";
        }
        if (!birthday.substring(0, 4).endsWith(birthYear)) {
            return "괄호 생년과 생년월일 불일치";
        }
        if (employeeNo.length() > 20) {
            return "사번 길이 초과";
        }
        if (!Set.of("재직", "퇴사").contains(employment)) {
            return "재직상태 확인";
        }
        return "";
    }

    private static ExistingEngineers readExisting(StandardEnvironment environment) throws SQLException {
        var properties = new Properties();
        properties.setProperty("user", environment.getRequiredProperty("spring.datasource.username"));
        properties.setProperty("password", environment.getProperty("spring.datasource.password", ""));
        properties.setProperty("connectTimeout", "5");
        properties.setProperty("readOnly", "true");
        properties.setProperty("readOnlyMode", "always");
        Set<Identity> identities = new HashSet<>();
        Map<String, Set<Identity>> byEmployee = new HashMap<>();
        long maximumId = 0;
        String sql = """
                SELECT namekor, birthday, employee_no,
                       CASE WHEN engr_id ~ '^E[0-9]{7,18}$' THEN substring(engr_id FROM 2)::bigint END AS numeric_id
                FROM pq_engineer_master
                """;
        try (var connection = DriverManager.getConnection(environment.getRequiredProperty("spring.datasource.url"), properties);
             var statement = connection.createStatement();
             var result = statement.executeQuery(sql)) {
            while (result.next()) {
                var identity = identity(result.getString("namekor"), birthday(result.getString("birthday")));
                identities.add(identity);
                String employeeNo = text(result.getString("employee_no"));
                if (!employeeNo.isEmpty()) {
                    byEmployee.computeIfAbsent(employeeNo, ignored -> new HashSet<>()).add(identity);
                }
                maximumId = Math.max(maximumId, result.getLong("numeric_id"));
            }
        }
        return new ExistingEngineers(identities, byEmployee, maximumId);
    }

    private static String classify(SourceRow row, ExistingEngineers existing,
            Map<String, Set<Identity>> sourceByEmployee, Map<Identity, Set<String>> sourceByIdentity,
            Set<Identity> uploaded) {
        if (row.employeeNo().isEmpty()) {
            return "사번 없음";
        }
        if (!row.issue().isEmpty()) {
            return row.issue();
        }
        if (existing.byEmployee().getOrDefault(row.employeeNo(), Set.of()).stream()
                .anyMatch(identity -> !identity.equals(row.identity()))) {
            return "기존 사번의 성명 또는 생년월일 불일치";
        }
        if (existing.identities().contains(row.identity())) {
            return "기존 등록";
        }
        if (sourceByEmployee.get(row.employeeNo()).size() > 1 || sourceByIdentity.get(row.identity()).size() > 1) {
            return "원본 사번과 성명·생년월일 매핑 충돌";
        }
        return uploaded.add(row.identity()) ? "신규 입력" : "원본 중복";
    }

    private static Identity identity(String name, String birthday) {
        return new Identity(text(name).toLowerCase(Locale.ROOT), birthday);
    }

    private static String birthday(String value) {
        String digits = text(value).replaceAll("[./\\s-]", "");
        if (!digits.matches("[0-9]{8}")) {
            return "";
        }
        try {
            LocalDate date = LocalDate.parse(digits, BIRTHDAY);
            return date.getYear() >= 1900 && !date.isAfter(LocalDate.now()) ? digits : "";
        } catch (DateTimeParseException exception) {
            return "";
        }
    }

    private static String text(String value) {
        return value == null ? "" : Normalizer.normalize(value, Normalizer.Form.NFKC).strip();
    }

    private static void writeCsv(Path target, List<String> headers, List<List<?>> records) throws IOException {
        Path temporary = Files.createTempFile(target.getParent(), ".engineer-master-", ".tmp");
        try {
            try (var writer = Files.newBufferedWriter(temporary, StandardCharsets.UTF_8)) {
                writer.write('\uFEFF');
                var format = CSVFormat.RFC4180.builder().setHeader(headers.toArray(String[]::new)).get();
                try (var csv = format.print(writer)) {
                    for (List<?> record : records) {
                        csv.printRecord(record);
                    }
                }
            }
            Files.move(temporary, target, StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temporary);
        }
    }

    private record Identity(String name, String birthday) {
    }

    private record SourceRow(int number, String sourceName, String sourceBirthday, String name, Identity identity,
                             String employeeNo, String department, String duty, String specialty, String employment,
                             String issue) {
    }

    private record ExistingEngineers(Set<Identity> identities, Map<String, Set<Identity>> byEmployee, long maximumId) {
    }
}
