import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  createWorkOverlapTeamComment,
  deleteWorkOverlapContact,
  deleteWorkOverlapTeamComment,
  listWorkOverlapContacts,
  listWorkOverlapTeamComments,
  saveWorkOverlapContact,
  updateWorkOverlapTeamComment,
  type WorkOverlapContactGroup,
  type WorkOverlapContactRecord,
  type WorkOverlapTeamCommentRecord,
} from "../api";
import { workOverlapContractQueryKeys } from "./queryKeys";

type Options = {
  contractNo: string;
  enabled: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  page: number;
  size: number;
};

export type WorkOverlapContactRow = {
  id: number;
  responsibility: string;
  department: string;
  name: string;
  phone: string;
};

export type WorkOverlapTeamCommentRow = {
  id: number;
  author: string;
  comment: string;
  commentedAt: Date;
  ownedByCurrentUser: boolean;
};

function toContactRow(record: WorkOverlapContactRecord): WorkOverlapContactRow {
  return {
    ...record,
    responsibility: record.responsibility ?? "",
    department: record.department ?? "",
    phone: record.phone ?? "",
  };
}

function toCommentRow(record: WorkOverlapTeamCommentRecord): WorkOverlapTeamCommentRow {
  return { ...record, commentedAt: new Date(record.commentedAt) };
}

export function useWorkOverlapContractContacts({
  contractNo, group, enabled, canCreate, canUpdate, deleteEnabled, page, size,
}: Options & { group: WorkOverlapContactGroup; deleteEnabled: boolean }) {
  const client = useQueryClient();
  const available = enabled && Boolean(contractNo);
  const invalidate = () => client.invalidateQueries({ queryKey: workOverlapContractQueryKeys.contacts(contractNo, group) });
  const contacts = useQuery({
    queryKey: workOverlapContractQueryKeys.contactPage(contractNo, group, page, size),
    queryFn: () => listWorkOverlapContacts(contractNo, group, { page, size }),
    enabled: available,
    placeholderData: keepPreviousData,
    select: toContactPage,
  });
  const save = useMutation({
    mutationFn: ({ id, responsibility, department, name, phone }: WorkOverlapContactRow) => {
      const creating = id < 0;
      if (!available || !(creating ? canCreate : canUpdate)) throw new Error("담당자 정보를 저장할 수 없습니다.");
      if (!name.trim()) throw new Error("이름을 입력해 주세요.");
      return saveWorkOverlapContact(contractNo, group, {
        responsibility: responsibility.trim() || null,
        department: department.trim() || null,
        name: name.trim(),
        phone: phone.trim() || null,
      }, creating ? undefined : id).then(toContactRow);
    },
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: number) => {
      if (!available || !deleteEnabled) throw new Error("담당자 정보를 삭제할 수 없습니다.");
      return deleteWorkOverlapContact(contractNo, group, id);
    },
    onSuccess: invalidate,
  });
  return { contacts, save, remove };
}

export function useWorkOverlapContractTeamComments({
  contractNo, enabled, canCreate, canUpdate, canDelete, viewer, page, size,
}: Options & { canDelete: boolean; viewer: string }) {
  const client = useQueryClient();
  const available = enabled && Boolean(contractNo);
  const invalidate = () => client.invalidateQueries({ queryKey: workOverlapContractQueryKeys.comments(contractNo) });
  const comments = useQuery({
    queryKey: workOverlapContractQueryKeys.commentPage(contractNo, viewer, page, size),
    queryFn: () => listWorkOverlapTeamComments(contractNo, { page, size }),
    enabled: available,
    placeholderData: keepPreviousData,
    select: toCommentPage,
  });
  const save = useMutation({
    mutationFn: ({ id, author, comment, commentedAt, ownedByCurrentUser }: WorkOverlapTeamCommentRow) => {
      const creating = id < 0;
      if (!available || !(creating ? canCreate : canUpdate)) throw new Error("팀 코멘트를 저장할 수 없습니다.");
      if (!creating && !ownedByCurrentUser) throw new Error("본인이 작성한 팀 코멘트만 수정할 수 있습니다.");
      if (!author.trim() || !comment.trim()) throw new Error("담당자와 코멘트를 입력해 주세요.");
      const input = { author: author.trim(), comment: comment.trim() };
      return (creating
        ? createWorkOverlapTeamComment(contractNo, { ...input, commentedAt: commentedAt.toISOString() })
        : updateWorkOverlapTeamComment(contractNo, id, input)).then(toCommentRow);
    },
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (row: WorkOverlapTeamCommentRow) => {
      if (!available || row.id <= 0 || !(row.ownedByCurrentUser || canDelete)) {
        throw new Error("팀 코멘트를 삭제할 권한이 없습니다.");
      }
      return deleteWorkOverlapTeamComment(contractNo, row.id);
    },
    onSuccess: invalidate,
  });
  return { comments, save, remove };
}

function toContactPage(page: Awaited<ReturnType<typeof listWorkOverlapContacts>>) {
  return { ...page, content: page.content.map(toContactRow) };
}

function toCommentPage(page: Awaited<ReturnType<typeof listWorkOverlapTeamComments>>) {
  return { ...page, content: page.content.map(toCommentRow) };
}
