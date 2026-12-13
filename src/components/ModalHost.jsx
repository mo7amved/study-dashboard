import React from 'react'
import { useUI, useUIActions } from '../state/UIContext.jsx'
import { ConfirmDialog, Modal } from './Modal.jsx'
import { LessonForm, SubjectForm } from './SubjectForms.jsx'
import TaskForm from './TaskForm.jsx'

/** Renders whichever dialog is open. Keyed so each dialog starts with fresh form state. */
export default function ModalHost() {
  const { modal } = useUI()
  const { closeModal } = useUIActions()
  if (!modal) return null

  switch (modal.type) {
    case 'task':
      return (
        <Modal key={modal.task?.id ?? 'new-task'} title={modal.task ? 'تعديل المهمة' : 'إضافة مهمة جديدة'} description={modal.task ? 'عدّل أي حاجة واحفظ.' : 'اكتب المهمة وسيب الباقي للتنظيم.'} onClose={closeModal}>
          <TaskForm task={modal.task} defaults={modal.defaults} />
        </Modal>
      )
    case 'subject':
      return (
        <Modal key={modal.subject?.id ?? 'new-subject'} title={modal.subject ? 'تعديل المادة' : 'إضافة مادة جديدة'} description="الاسم واللون بيظهروا في كل مكان." onClose={closeModal}>
          <SubjectForm subject={modal.subject} />
        </Modal>
      )
    case 'lesson':
      return (
        <Modal key={modal.lesson?.id ?? 'new-lesson'} title={modal.lesson ? 'تعديل الدرس' : 'إضافة درس جديد'} onClose={closeModal}>
          <LessonForm subjectId={modal.subjectId} lesson={modal.lesson} />
        </Modal>
      )
    case 'confirm':
      return <ConfirmDialog {...modal} onClose={closeModal} />
    default:
      return null
  }
}
