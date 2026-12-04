package com.cheil.cheil_be.application.workoverlap.contract.model;

public record WorkOverlapContact(long id, String responsibility, String department, String name, String phone) {
    public enum Group {
        COMPANY,
        JOINT_CONTRACTOR
    }

    public record Input(String responsibility, String department, String name, String phone) {
    }
}
