package com.cheil.cheil_be.adapter.in.web.reference;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.restdocs.mockmvc.MockMvcRestDocumentation.document;
import static org.springframework.restdocs.operation.preprocess.Preprocessors.preprocessRequest;
import static org.springframework.restdocs.operation.preprocess.Preprocessors.preprocessResponse;
import static org.springframework.restdocs.operation.preprocess.Preprocessors.prettyPrint;
import static org.springframework.restdocs.payload.PayloadDocumentation.fieldWithPath;
import static org.springframework.restdocs.payload.PayloadDocumentation.responseFields;
import static org.springframework.restdocs.request.RequestDocumentation.parameterWithName;
import static org.springframework.restdocs.request.RequestDocumentation.queryParameters;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.restdocs.test.autoconfigure.AutoConfigureRestDocs;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.cheil.cheil_be.adapter.in.web.certification.CertificationController;
import com.cheil.cheil_be.adapter.in.web.client.ClientController;
import com.cheil.cheil_be.adapter.in.web.commoncode.CommonCodeController;
import com.cheil.cheil_be.adapter.in.web.department.DepartmentController;
import com.cheil.cheil_be.adapter.in.web.constructiontype.ConstructionTypeController;
import com.cheil.cheil_be.application.certification.port.in.CertificationUseCase;
import com.cheil.cheil_be.application.client.model.ClientUpsertCommand;
import com.cheil.cheil_be.application.client.port.in.ClientUseCase;
import com.cheil.cheil_be.application.commoncode.port.in.CommonCodeAdminUseCase;
import com.cheil.cheil_be.application.department.service.DepartmentAdminService;
import com.cheil.cheil_be.application.constructiontype.port.in.ConstructionTypeUseCase;
import com.cheil.cheil_be.application.userauth.port.in.ValidateLoginSessionUseCase;
import com.cheil.cheil_be.application.userauth.service.LoginAccessTokenService;
import com.cheil.cheil_be.common.security.MenuPermissionGuard;
import com.cheil.cheil_be.config.security.AppSecurityProperties;
import com.cheil.cheil_be.config.security.ServiceCredentialRegistry;

@WebMvcTest(controllers = {
        CommonCodeController.class,
        ConstructionTypeController.class,
        CertificationController.class,
        DepartmentController.class,
        ClientController.class
})
@AutoConfigureMockMvc(addFilters = false)
@AutoConfigureRestDocs(outputDir = "build/generated-snippets")
class CommonReferenceControllersRestDocsTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CommonCodeAdminUseCase commonCodeAdminUseCase;

    @MockitoBean
    private ConstructionTypeUseCase constructionTypeUseCase;

    @MockitoBean
    private CertificationUseCase certificationUseCase;

    @MockitoBean
    private DepartmentAdminService departmentAdminService;

    @MockitoBean
    private MenuPermissionGuard menuPermissionGuard;

    @MockitoBean
    private ClientUseCase clientUseCase;

    @MockitoBean
    private LoginAccessTokenService loginAccessTokenService;

    @MockitoBean
    private ValidateLoginSessionUseCase validateLoginSessionUseCase;

    @MockitoBean
    private AppSecurityProperties appSecurityProperties;

    @MockitoBean
    private Clock clock;

    @MockitoBean
    private ServiceCredentialRegistry serviceCredentialRegistry;

    @Test
    void listCommonCodesDocumentsQueryContract() throws Exception {
        when(commonCodeAdminUseCase.findAll(any())).thenReturn(List.of());

        mockMvc.perform(get("/code/common-codes")
                        .param("codeLevel", "2")
                        .param("level1Code", "ST")
                        .param("useYn", "true"))
                .andExpect(status().isOk())
                .andDo(document("code-common-codes-list", preprocessRequest(prettyPrint()), preprocessResponse(prettyPrint()),
                        queryParameters(
                                parameterWithName("keyword").description("Optional code name search.").optional(),
                                parameterWithName("useYn").description("Use status filter.").optional(),
                                parameterWithName("codeLevel").description("Code level filter.").optional(),
                                parameterWithName("level1Code").description("Level 1 code filter.").optional(),
                                parameterWithName("level2Code").description("Level 2 code filter.").optional(),
                                parameterWithName("level2CodePrefix").description("Level 2 code prefix filter.").optional(),
                                parameterWithName("level3Code").description("Level 3 code filter.").optional(),
                                parameterWithName("refValue1Contains").description("Reference value search.").optional(),
                                parameterWithName("sort").description("Sort option.").optional(),
                                parameterWithName("bypassCache").description("Whether to bypass the code cache.").optional()
                        ), responseFields(fieldWithPath("[]").description("Common code records."))));
    }

    @Test
    void listConstructionTypesDocumentsQueryContract() throws Exception {
        when(constructionTypeUseCase.findAll(any())).thenReturn(List.of());

        mockMvc.perform(get("/code/construction-types").param("codeLevel", "2").param("level1Code", "ST"))
                .andExpect(status().isOk())
                .andDo(document("code-construction-types-list", preprocessRequest(prettyPrint()), preprocessResponse(prettyPrint()),
                        queryParameters(
                                parameterWithName("keyword").description("Optional code name search.").optional(),
                                parameterWithName("useYn").description("Use status filter.").optional(),
                                parameterWithName("codeLevel").description("Code level filter.").optional(),
                                parameterWithName("level1Code").description("Level 1 code filter.").optional(),
                                parameterWithName("level2Code").description("Level 2 code filter.").optional()
                        ), responseFields(fieldWithPath("[]").description("Construction type records."))));
    }

    @Test
    void listCertificationsDocumentsQueryContract() throws Exception {
        when(certificationUseCase.findAll(any())).thenReturn(List.of());

        mockMvc.perform(get("/code/certifications").param("certKind", "1"))
                .andExpect(status().isOk())
                .andDo(document("code-certifications-list", preprocessRequest(prettyPrint()), preprocessResponse(prettyPrint()),
                        queryParameters(parameterWithName("certKind").description("Certification kind filter.").optional()),
                        responseFields(fieldWithPath("[]").description("Certification records."))));
    }

    @Test
    void listDepartmentsDocumentsQueryContract() throws Exception {
        when(departmentAdminService.findAll(any())).thenReturn(List.of());

        mockMvc.perform(get("/code/department").param("keyword", "head").param("useYn", "true"))
                .andExpect(status().isOk())
                .andDo(document("code-departments-list", preprocessRequest(prettyPrint()), preprocessResponse(prettyPrint()),
                        queryParameters(
                                parameterWithName("keyword").description("Optional department name search.").optional(),
                                parameterWithName("useYn").description("Use status filter.").optional()
                        ), responseFields(fieldWithPath("[]").description("Department records."))));
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"parentCode\":\"P01\"}", "{\"parentCode\":\"P01\",\"after\":null}",
            "{\"parentCode\":\"P01\",\"after\":false}"})
    void movesDepartmentUnderParentWithoutRequiringAnAfterFlag(String body) throws Exception {
        mockMvc.perform(put("/code/department/D01/position").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNoContent());

        verify(departmentAdminService).move("D01", "P01", null, false);
    }

    @Test
    void movesDepartmentAfterTheSpecifiedRootSibling() throws Exception {
        mockMvc.perform(put("/code/department/D01/position").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"parentCode":null,"siblingCode":"D02","after":true}
                                """))
                .andExpect(status().isNoContent());

        verify(departmentAdminService).move("D01", null, "D02", true);
    }

    @Test
    void listClientsDocumentsQueryAndPageContract() throws Exception {
        when(clientUseCase.findAll(any(), any()))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 20), 0));

        mockMvc.perform(get("/code/client-codes")
                        .param("businessName", "client")
                        .param("orderClass", "A")
                        .param("companyType", "1")
                        .param("page", "0")
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andDo(document("code-client-codes-list", preprocessRequest(prettyPrint()), preprocessResponse(prettyPrint()),
                        queryParameters(
                                parameterWithName("businessName").description("Business or client name search.").optional(),
                                parameterWithName("orderClass").description("Order class filter.").optional(),
                                parameterWithName("companyType").description("Company type filter.").optional(),
                                parameterWithName("page").description("Zero-based page number.").optional(),
                                parameterWithName("size").description("Page size.").optional()
                        ), responseFields(
                                fieldWithPath("content").description("Client records."),
                                fieldWithPath("page").description("Zero-based page number."),
                                fieldWithPath("size").description("Page size."),
                                fieldWithPath("totalElements").description("Total number of clients."),
                                fieldWithPath("totalPages").description("Total number of pages."),
                                fieldWithPath("first").description("Whether this is the first page."),
                                fieldWithPath("last").description("Whether this is the last page.")
                        )));
    }

    @Test
    void updatesClientCategoryIndependentlyOfTheOrderClass() throws Exception {
        when(clientUseCase.update(eq("C1"), any())).thenAnswer(invocation ->
                invocation.<ClientUpsertCommand>getArgument(1).toDomain(null, Instant.EPOCH, "TEST"));

        mockMvc.perform(put("/code/client-codes/C1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientCode":"C1","orderNameLong":"발주처","orderClass":"A","clientCategory":" 공공기관 "}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderClass").value("A"))
                .andExpect(jsonPath("$.clientCategory").value("공공기관"));
    }
}
