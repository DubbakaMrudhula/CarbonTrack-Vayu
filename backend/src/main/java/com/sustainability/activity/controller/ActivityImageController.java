package com.sustainability.activity.controller;

import com.sustainability.activity.dto.ImageAnalysisDtos.AnalyzeImageJsonRequest;
import com.sustainability.activity.dto.ImageAnalysisDtos.ImageActivityAnalysisResponse;
import com.sustainability.activity.service.GeminiImageAnalysisService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/activities")
@PreAuthorize("hasRole('USER')")
public class ActivityImageController {

    private final GeminiImageAnalysisService imageAnalysisService;

    public ActivityImageController(GeminiImageAnalysisService imageAnalysisService) {
        this.imageAnalysisService = imageAnalysisService;
    }

    @PostMapping(value = "/analyze-image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImageActivityAnalysisResponse> analyzeImage(
        @RequestParam("file") MultipartFile file,
        @RequestParam(value = "autoLog", defaultValue = "false") boolean autoLog,
        @RequestParam(value = "logDate", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate logDate
    ) {
        return ResponseEntity.ok(imageAnalysisService.analyzeAndOptionallyLog(file, autoLog, logDate));
    }

    @PostMapping(value = "/analyze-image", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<ImageActivityAnalysisResponse> analyzeImageJson(
        @Valid @RequestBody AnalyzeImageJsonRequest request
    ) {
        return ResponseEntity.ok(imageAnalysisService.analyzeBase64AndOptionallyLog(
            request.imageBase64(),
            request.mimeType(),
            request.autoLog(),
            request.logDate()
        ));
    }
}
