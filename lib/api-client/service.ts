import type { Language } from '../i18n';
import type {
  ChatConversation,
  ChatMessage,
  ChatMessagePage,
  InviteItem,
  MyEventsTab,
  ReportReason,
  ReportTargetType,
  User,
} from '../types';
import { ApiTransport } from './core';
import { AuthClient, type AuthAttemptOptions, type OAuthParams, type RegisterParams } from './auth';
import { ChatClient, type ConversationPageParams } from './chat';
import {
  EventsClient,
  type CreateEventPayload,
  type EventFeedParams,
  type EventsPageParams,
  type UpdateEventPayload,
} from './events';
import { InvitesClient, type InvitePageParams, type InvitePayload } from './invites';
import {
  NotificationsClient,
  type NotificationPageParams,
  type PushSubscriptionInput,
} from './notifications';
import { PeopleClient, type NearbyUsersQuery } from './people';
import { SafetyClient } from './safety';
import { UploadsClient, type UploadImageKind } from './uploads';

/**
 * Public API facade. It keeps the existing method names and result contracts
 * while the transport session and each domain live in separate modules.
 */
export class ApiService extends ApiTransport {
  private readonly authClient: AuthClient;
  private readonly eventsClient: EventsClient;
  private readonly peopleClient: PeopleClient;
  private readonly invitesClient: InvitesClient;
  private readonly chatClient: ChatClient;
  private readonly notificationsClient: NotificationsClient;
  private readonly safetyClient: SafetyClient;
  private readonly uploadsClient: UploadsClient;

  constructor(cookieMode?: boolean) {
    super(cookieMode);
    this.authClient = new AuthClient(this, this.getAuthInternals());
    this.eventsClient = new EventsClient(this);
    this.peopleClient = new PeopleClient(this);
    this.invitesClient = new InvitesClient(this);
    this.chatClient = new ChatClient(this);
    this.notificationsClient = new NotificationsClient(this);
    this.safetyClient = new SafetyClient(this);
    this.uploadsClient = new UploadsClient(this);
  }

  getEventsPage(params: EventsPageParams = {}) {
    return this.eventsClient.getEventsPage(params);
  }

  getMe() {
    return this.authClient.getMe();
  }

  getAuthError() {
    return this.authClient.getAuthError();
  }

  initAuth() {
    return this.authClient.initAuth();
  }

  register(params: RegisterParams, options?: AuthAttemptOptions) {
    return this.authClient.register(params, options);
  }

  login(params: { email: string; password: string }, options?: AuthAttemptOptions) {
    return this.authClient.login(params, options);
  }

  loginWithProvider(
    provider: 'google' | 'apple',
    params: OAuthParams,
    options?: AuthAttemptOptions
  ) {
    return this.authClient.loginWithProvider(provider, params, options);
  }

  revalidateSession() {
    return this.authClient.revalidateSession();
  }

  forgotPassword(email: string, lang: Language) {
    return this.authClient.forgotPassword(email, lang);
  }

  resetPassword(token: string, password: string) {
    return this.authClient.resetPassword(token, password);
  }

  confirmEmailChange(token: string) {
    return this.authClient.confirmEmailChange(token);
  }

  requestEmailChange(newEmail: string, currentPassword: string, lang: Language) {
    return this.authClient.requestEmailChange(newEmail, currentPassword, lang);
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.authClient.changePassword(currentPassword, newPassword);
  }

  verifyEmail(token: string) {
    return this.authClient.verifyEmail(token);
  }

  resendVerification(lang: Language) {
    return this.authClient.resendVerification(lang);
  }

  logout() {
    return this.authClient.logout();
  }

  logoutAll() {
    return this.authClient.logoutAll();
  }

  acceptGuidelines(version: string) {
    return this.authClient.acceptGuidelines(version);
  }

  async getEvents(params: EventFeedParams = {}) {
    const page = await this.getEventsPage(params);
    return page?.data ?? null;
  }

  toggleRsvp(eventId: string) {
    return this.eventsClient.toggleRsvp(eventId);
  }

  decideAttendee(eventId: string, userId: string, approve: boolean, reason?: string) {
    return this.eventsClient.decideAttendee(eventId, userId, approve, reason);
  }

  createEvent(eventData: CreateEventPayload) {
    return this.eventsClient.createEvent(eventData);
  }

  getEventById(id: string) {
    return this.eventsClient.getEventById(id);
  }

  updateEvent(id: string, payload: UpdateEventPayload) {
    return this.eventsClient.updateEvent(id, payload);
  }

  cancelEvent(id: string, reason?: string) {
    return this.eventsClient.cancelEvent(id, reason);
  }

  downloadEventCalendar(id: string, lang: Language) {
    return this.eventsClient.downloadEventCalendar(id, lang);
  }

  getEventChat(eventId: string, options: Parameters<EventsClient['getEventChat']>[1] = {}) {
    return this.eventsClient.getEventChat(eventId, options);
  }

  sendEventChatMessage(
    eventId: string,
    text: string,
    clientMessageId?: string,
    options: Parameters<EventsClient['sendEventChatMessage']>[3] = {}
  ) {
    return this.eventsClient.sendEventChatMessage(eventId, text, clientMessageId, options);
  }

  editEventMessage(eventId: string, messageId: string, text: string) {
    return this.eventsClient.editEventMessage(eventId, messageId, text);
  }

  deleteEventMessage(eventId: string, messageId: string) {
    return this.eventsClient.deleteEventMessage(eventId, messageId);
  }

  setEventMuted(eventId: string, muted: boolean) {
    return this.eventsClient.setEventMuted(eventId, muted);
  }

  listMyEvents(tab: MyEventsTab, cursor?: string) {
    return this.eventsClient.listMyEvents(tab, cursor);
  }

  removeAttendee(eventId: string, userId: string, reason?: string) {
    return this.eventsClient.removeAttendee(eventId, userId, reason);
  }

  deleteEventPermanently(id: string) {
    return this.eventsClient.deleteEventPermanently(id);
  }

  joinWaitlist(eventId: string) {
    return this.eventsClient.joinWaitlist(eventId);
  }

  leaveWaitlist(eventId: string) {
    return this.eventsClient.leaveWaitlist(eventId);
  }

  listBookmarks() {
    return this.eventsClient.listBookmarks();
  }

  setBookmark(eventId: string, bookmarked: boolean) {
    return this.eventsClient.setBookmark(eventId, bookmarked);
  }

  checkInAttendee(eventId: string, userId: string, checkedIn?: boolean) {
    return this.eventsClient.checkInAttendee(eventId, userId, checkedIn);
  }

  requestHostReview(note?: string) {
    return this.peopleClient.requestHostReview(note);
  }

  getNearbyUsers(options?: NearbyUsersQuery) {
    return this.peopleClient.getNearbyUsers(options);
  }

  getMemberPreviews() {
    return this.peopleClient.getMemberPreviews();
  }

  updateProfile(profile: Partial<User> & { onboardingCompleted?: boolean }) {
    return this.peopleClient.updateProfile(profile);
  }

  getSessions() {
    return this.peopleClient.getSessions();
  }

  revokeSession(sessionId: string) {
    return this.peopleClient.revokeSession(sessionId);
  }

  revokeOtherSessions() {
    return this.peopleClient.revokeOtherSessions();
  }

  exportData() {
    return this.peopleClient.exportData();
  }

  deleteAccount(
    passwordOrOptions: string | { password?: string; confirmPhrase?: string },
    lang: Language = 'en'
  ) {
    return this.peopleClient.deleteAccount(passwordOrOptions, lang);
  }

  blockUser(id: string) {
    return this.peopleClient.blockUser(id);
  }

  unblockUser(id: string) {
    return this.peopleClient.unblockUser(id);
  }

  getBlockedUsers(): Promise<User[] | null> {
    return this.peopleClient.getBlockedUsers();
  }

  listFollowing(): Promise<string[] | null> {
    return this.peopleClient.listFollowing();
  }

  setFollowHost(hostId: string, following: boolean): Promise<boolean> {
    return this.peopleClient.setFollowHost(hostId, following);
  }

  getInvites(): Promise<{ received: InviteItem[]; sent: InviteItem[] } | null> {
    return this.invitesClient.getInvites();
  }

  getInvitesPage(type: 'received' | 'sent', params: InvitePageParams = {}) {
    return this.invitesClient.getInvitesPage(type, params);
  }

  sendInvite(payload: InvitePayload) {
    return this.invitesClient.sendInvite(payload);
  }

  acceptInvite(inviteId: string) {
    return this.invitesClient.acceptInvite(inviteId);
  }

  declineInvite(inviteId: string) {
    return this.invitesClient.declineInvite(inviteId);
  }

  getConversations(): Promise<ChatConversation[] | null> {
    return this.chatClient.getConversations();
  }

  getConversationsPage(params: ConversationPageParams = {}) {
    return this.chatClient.getConversationsPage(params);
  }

  getMessages(conversationId: string): Promise<ChatMessage[] | null> {
    return this.chatClient.getMessages(conversationId);
  }

  getMessagePage(
    conversationId: string,
    options: { limit?: number; before?: string | null } = {}
  ): Promise<ChatMessagePage | null> {
    return this.chatClient.getMessagePage(conversationId, options);
  }

  sendMessage(conversationId: string, text: string, clientMessageId?: string) {
    return this.chatClient.sendMessage(conversationId, text, clientMessageId);
  }

  getNotifications(params: NotificationPageParams = {}) {
    return this.notificationsClient.getNotifications(params);
  }

  markNotificationRead(id: string) {
    return this.notificationsClient.markNotificationRead(id);
  }

  markAllNotificationsRead() {
    return this.notificationsClient.markAllNotificationsRead();
  }

  getPushVapidKey() {
    return this.notificationsClient.getPushVapidKey();
  }

  subscribePush(input: PushSubscriptionInput) {
    return this.notificationsClient.subscribePush(input);
  }

  unsubscribePush(endpoint: string) {
    return this.notificationsClient.unsubscribePush(endpoint);
  }

  report(input: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details?: string;
  }) {
    return this.safetyClient.report(input);
  }

  uploadImage(file: File, kind: UploadImageKind) {
    return this.uploadsClient.uploadImage(file, kind);
  }
}

export const api = new ApiService();
