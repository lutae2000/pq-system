package com.cheil.cheil_be.application.workoverlap.contract.model;

import java.time.Instant;

public record WorkOverlapTeamComment(long id, String author, String comment, Instant commentedAt, String createdId) {
    public record Input(String author, String comment) {
    }

    public record View(long id, String author, String comment, Instant commentedAt, boolean ownedByCurrentUser) {
    }
}
