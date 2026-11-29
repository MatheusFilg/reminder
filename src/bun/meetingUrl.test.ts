import { describe, expect, test } from "bun:test";
import {
	extractMeetingUrlFromGoogleEvent,
	normalizeExternalUrl,
} from "./meetingUrl";

describe("meetingUrl", () => {
	test("normalizeExternalUrl aceita http(s) e rejeita outros esquemas", () => {
		expect(normalizeExternalUrl("https://meet.google.com/abc-defg-hij")).toBe(
			"https://meet.google.com/abc-defg-hij",
		);
		expect(normalizeExternalUrl("javascript:alert(1)")).toBeNull();
		expect(
			normalizeExternalUrl("Sala 1 https://meet.google.com/xyz"),
		).toBe("https://meet.google.com/xyz");
	});

	test("prioriza conferenceData video", () => {
		const url = extractMeetingUrlFromGoogleEvent({
			hangoutLink: "https://meet.google.com/old",
			conferenceData: {
				entryPoints: [
					{ entryPointType: "phone", uri: "tel:+123" },
					{
						entryPointType: "video",
						uri: "https://meet.google.com/new-room",
					},
				],
			},
		});
		expect(url).toBe("https://meet.google.com/new-room");
	});

	test("usa hangoutLink e location", () => {
		expect(
			extractMeetingUrlFromGoogleEvent({
				hangoutLink: "https://meet.google.com/aaa-bbb-ccc",
			}),
		).toBe("https://meet.google.com/aaa-bbb-ccc");
		expect(
			extractMeetingUrlFromGoogleEvent({
				location: "https://zoom.us/j/123456789",
			}),
		).toBe("https://zoom.us/j/123456789");
	});

	test("descrição com host conhecido", () => {
		expect(
			extractMeetingUrlFromGoogleEvent({
				description: "Entrar: https://teams.microsoft.com/l/meetup-join/19%3afoo",
			}),
		).toMatch(/^https:\/\/teams\.microsoft\.com/);
	});
});