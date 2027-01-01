export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Required extends keyof Row = never> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      locales: Table<
        {
          code: "en" | "ta";
          english_name: string;
          native_name: string;
        },
        "code" | "english_name" | "native_name"
      >;
      subjects: Table<
        {
          id: string;
          slug: string;
          sort_order: number;
          is_active: boolean;
          created_at: string;
        },
        "slug"
      >;
      subject_translations: Table<
        {
          subject_id: string;
          locale_code: "en" | "ta";
          name: string;
          description: string;
        },
        "subject_id" | "locale_code" | "name"
      >;
      syllabus_versions: Table<
        {
          id: string;
          subject_id: string;
          version_label: string;
          is_active: boolean;
          created_at: string;
        },
        "subject_id" | "version_label"
      >;
      syllabus_units: Table<
        {
          id: string;
          syllabus_version_id: string;
          parent_unit_id: string | null;
          slug: string;
          unit_code: string | null;
          sort_order: number;
          is_published: boolean;
          created_at: string;
        },
        "syllabus_version_id" | "slug"
      >;
      syllabus_unit_translations: Table<
        {
          unit_id: string;
          locale_code: "en" | "ta";
          title: string;
          description: string;
        },
        "unit_id" | "locale_code" | "title"
      >;
      papers: Table<
        {
          id: string;
          subject_id: string;
          exam_year: number;
          paper_number: number;
          paper_format: "mcq" | "structured" | "mixed";
          is_published: boolean;
          created_at: string;
        },
        "subject_id" | "exam_year" | "paper_number" | "paper_format"
      >;
      paper_languages: Table<
        {
          paper_id: string;
          locale_code: "en" | "ta";
          configured_by: string | null;
          created_at: string;
        },
        "paper_id" | "locale_code"
      >;
      questions: Table<
        {
          id: string;
          paper_id: string;
          parent_question_id: string | null;
          slug: string;
          question_number: string;
          display_order: number;
          kind: "mcq" | "structured" | "essay";
          marks: number | null;
          difficulty: "easy" | "medium" | "hard" | null;
          is_published: boolean;
          workflow_status: "draft" | "review" | "approved" | "published";
          approved_by: string | null;
          approved_at: string | null;
          published_by: string | null;
          published_at: string | null;
          created_at: string;
        },
        "paper_id" | "slug" | "question_number" | "display_order" | "kind"
      >;
      question_translations: Table<
        {
          question_id: string;
          locale_code: "en" | "ta";
          short_title: string | null;
          content_blocks: Json;
        },
        "question_id" | "locale_code"
      >;
      question_options: Table<
        {
          question_id: string;
          option_number: number;
          display_order: number;
        },
        "question_id" | "option_number" | "display_order"
      >;
      question_option_translations: Table<
        {
          question_id: string;
          option_number: number;
          locale_code: "en" | "ta";
          content_blocks: Json;
        },
        "question_id" | "option_number" | "locale_code"
      >;
      question_answers: Table<
        {
          question_id: string;
          correct_option_number: number | null;
          answer_data: Json;
        },
        "question_id"
      >;
      question_answer_translations: Table<
        {
          question_id: string;
          locale_code: "en" | "ta";
          solution_blocks: Json;
          marking_scheme_blocks: Json;
        },
        "question_id" | "locale_code"
      >;
      question_units: Table<
        {
          question_id: string;
          unit_id: string;
          is_primary: boolean;
        },
        "question_id" | "unit_id"
      >;
      admin_memberships: Table<
        {
          user_id: string;
          role: "admin" | "editor" | "reviewer" | "publisher";
          created_by: string | null;
          created_at: string;
        },
        "user_id" | "role"
      >;
      paper_sources: Table<
        {
          id: string;
          paper_id: string;
          source_name: string;
          file_name: string;
          storage_path: string;
          authorization_note: string;
          uploaded_by: string;
          created_at: string;
        },
        | "paper_id"
        | "source_name"
        | "file_name"
        | "storage_path"
        | "authorization_note"
        | "uploaded_by"
      >;
      admin_audit_log: Table<
        {
          id: number;
          actor_id: string | null;
          action: "insert" | "update" | "delete";
          entity_type: string;
          entity_id: string | null;
          old_data: Json | null;
          new_data: Json | null;
          created_at: string;
        },
        "action" | "entity_type"
      >;
      student_profiles: Table<
        {
          user_id: string;
          display_name: string;
          preferred_locale: "en" | "ta";
          preferred_subject_id: string | null;
          created_at: string;
          updated_at: string;
        },
        "user_id"
      >;
      student_question_attempts: Table<
        {
          id: string;
          user_id: string;
          question_id: string;
          selected_option: number | null;
          written_response: string | null;
          is_correct: boolean | null;
          completed_at: string;
        },
        "user_id" | "question_id"
      >;
      student_exam_attempts: Table<
        {
          id: string;
          user_id: string;
          paper_id: string;
          locale_code: "en" | "ta";
          duration_seconds: number;
          started_at: string;
          deadline_at: string;
          submitted_at: string | null;
          objective_earned_marks: number | null;
          objective_available_marks: number | null;
          manual_question_count: number | null;
        },
        | "user_id"
        | "paper_id"
        | "locale_code"
        | "duration_seconds"
        | "deadline_at"
      >;
      student_exam_answers: Table<
        {
          exam_attempt_id: string;
          question_id: string;
          selected_option: number | null;
          written_response: string | null;
          flagged_for_review: boolean;
          saved_at: string;
        },
        "exam_attempt_id" | "question_id"
      >;
      paper_import_jobs: Table<
        {
          id: string;
          paper_id: string | null;
          source_id: string | null;
          locale_code: "en" | "ta";
          subject_slug: string;
          exam_year: number;
          paper_number: number;
          extraction_method: "pdf_text" | "ocr" | "hybrid";
          status: "queued" | "extracted" | "in_review" | "completed" | "failed";
          source_filename: string;
          source_reference: string;
          raw_text: string | null;
          extracted_count: number;
          verified_count: number;
          error_message: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        },
        | "locale_code"
        | "subject_slug"
        | "exam_year"
        | "paper_number"
        | "source_filename"
        | "source_reference"
      >;
      imported_question_candidates: Table<
        {
          id: string;
          job_id: string;
          question_number: string;
          display_order: number;
          kind: "mcq" | "structured" | "essay";
          marks: number | null;
          topic_hint: string | null;
          stem_text: string;
          options_json: Json;
          math_expressions: Json;
          has_diagram_hint: boolean;
          has_table_hint: boolean;
          correct_option_number: number | null;
          explanation_text: string | null;
          confidence_score: number;
          review_status:
            | "imported"
            | "pending_review"
            | "approved"
            | "rejected"
            | "published";
          published_question_id: string | null;
          reviewer_notes: string | null;
          created_at: string;
          updated_at: string;
        },
        "job_id" | "question_number" | "display_order" | "kind" | "stem_text"
      >;
      simulations: Table<
        {
          id: string;
          slug: string;
          subject_slug: string;
          unit_slug: string | null;
          title_en: string;
          title_ta: string;
          title_si: string;
          description_en: string;
          description_ta: string;
          description_si: string;
          is_published: boolean;
          sort_order: number;
          created_at: string;
        },
        | "slug"
        | "subject_slug"
        | "title_en"
        | "title_ta"
        | "title_si"
        | "description_en"
        | "description_ta"
        | "description_si"
      >;
      question_simulations: Table<
        {
          question_id: string;
          simulation_id: string;
        },
        "question_id" | "simulation_id"
      >;
      student_question_bookmarks: Table<
        {
          user_id: string;
          question_id: string;
          created_at: string;
        },
        "user_id" | "question_id"
      >;
      student_collections: Table<
        {
          id: string;
          user_id: string;
          name: string;
          created_at: string;
          updated_at: string;
        },
        "user_id" | "name"
      >;
      student_collection_questions: Table<
        {
          collection_id: string;
          user_id: string;
          question_id: string;
          created_at: string;
        },
        "collection_id" | "user_id" | "question_id"
      >;
    };
    Views: Record<string, never>;
    Functions: {
      submit_question_answer: {
        Args: {
          p_question_id: string;
          p_locale: string;
          p_option_number?: number | null;
        };
        Returns: Json;
      };
      current_admin_role: {
        Args: Record<string, never>;
        Returns: string | null;
      };
      has_admin_role: {
        Args: {
          p_roles: string[];
        };
        Returns: boolean;
      };
      transition_question_status: {
        Args: {
          p_question_id: string;
          p_workflow_status: string;
        };
        Returns: undefined;
      };
      admin_save_paper: {
        Args: {
          p_paper_id: string | null;
          p_paper: Json;
        };
        Returns: string;
      };
      admin_save_question: {
        Args: {
          p_question_id: string | null;
          p_question: Json;
        };
        Returns: string;
      };
      admin_save_syllabus_version: {
        Args: {
          p_version_id: string | null;
          p_version: Json;
        };
        Returns: string;
      };
      admin_save_syllabus_unit: {
        Args: {
          p_unit_id: string | null;
          p_unit: Json;
        };
        Returns: string;
      };
      search_published_questions: {
        Args: {
          p_query?: string | null;
          p_subject_slug?: string | null;
          p_exam_year?: number | null;
          p_unit_id?: string | null;
          p_kind?: string | null;
          p_locale?: string;
          p_difficulty?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: Json;
      };
      record_student_practice_attempt: {
        Args: {
          p_question_id: string;
          p_locale: string;
          p_option_number?: number | null;
          p_written_response?: string | null;
        };
        Returns: Json;
      };
      start_student_exam_attempt: {
        Args: {
          p_paper_id: string;
          p_locale: string;
        };
        Returns: Json;
      };
      save_student_exam_answer: {
        Args: {
          p_attempt_id: string;
          p_question_id: string;
          p_option_number?: number | null;
          p_written_response?: string | null;
        };
        Returns: Json;
      };
      submit_student_exam_attempt: {
        Args: {
          p_attempt_id: string;
        };
        Returns: Json;
      };
      auto_submit_student_exam_attempt: {
        Args: {
          p_attempt_id: string;
        };
        Returns: Json;
      };
      get_student_learning_summary: {
        Args: {
          p_locale: string;
        };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
