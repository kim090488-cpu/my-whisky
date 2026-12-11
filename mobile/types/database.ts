// init_schema.sql 과 동기. 추후 `npx supabase gen types typescript --linked` 으로 자동 생성 교체.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type DistilleryStatus = "active" | "silent" | "closed" | "demolished" | "planned";
export type WhiskyCountry =
  | "scotland" | "ireland" | "usa" | "canada" | "japan" | "india"
  | "taiwan" | "australia" | "france" | "sweden" | "germany"
  | "south_korea" | "other";
export type BottlerKind = "official" | "independent" | "private";
export type CaskType =
  | "bourbon" | "sherry" | "port" | "wine" | "rum"
  | "virgin_oak" | "refill" | "mixed" | "other" | "unknown";
export type CollectionStatus = "owned" | "opened" | "finished" | "wishlist";
export type TastingVisibility = "public" | "followers" | "private";
export type PostVisibility = "public" | "followers" | "private";
export type PriceSource = "retail" | "auction" | "secondhand" | "duty_free";
export type ReportTarget = "tasting" | "comment" | "user" | "bottling";
export type ReportReason = "spam" | "abuse" | "false_info" | "copyright" | "other";
export type ReportStatus = "open" | "in_progress" | "resolved" | "dismissed";
export type FeedbackStatus = "open" | "in_progress" | "resolved";
export type CommunityCategory = "question" | "recommendation" | "tip" | "free";
export type ShelfTheme = "wood" | "glass" | "modern" | "vintage";
export type AdminActionType =
  | "hide_tasting" | "unhide_tasting"
  | "hide_comment" | "unhide_comment"
  | "suspend_user" | "unsuspend_user"
  | "update_feedback";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          bio: string | null;
          avatar_url: string | null;
          follower_count: number;
          following_count: number;
          is_admin: boolean;
          notify_like: boolean;
          notify_comment: boolean;
          notify_follow: boolean;
          suspended_at: string | null;
          suspended_until: string | null;
          suspension_reason: string | null;
          last_seen_at: string | null;
          referral_code: string | null;
          referred_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          display_name?: string | null;
          bio?: string | null;
          avatar_url?: string | null;
          notify_like?: boolean;
          notify_comment?: boolean;
          notify_follow?: boolean;
          referral_code?: string | null;
          referred_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]> & {
          suspended_at?: string | null;
          suspended_until?: string | null;
          suspension_reason?: string | null;
          last_seen_at?: string | null;
        };
        Relationships: [];
      };
      follows: {
        Row: {
          id: string;
          follower_id: string;
          followee_id: string;
          created_at: string;
        };
        Insert: {
          follower_id: string;
          followee_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["follows"]["Insert"]>;
        Relationships: [];
      };
      distilleries: {
        Row: {
          id: string;
          name: string;
          name_kr: string | null;
          country: WhiskyCountry;
          region: string | null;
          status: DistilleryStatus;
          founded_year: number | null;
          closed_year: number | null;
          website: string | null;
          lat: number | null;
          lng: number | null;
          description: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          name: string;
          name_kr?: string | null;
          country: WhiskyCountry;
          region?: string | null;
          status?: DistilleryStatus;
          founded_year?: number | null;
          closed_year?: number | null;
          website?: string | null;
          lat?: number | null;
          lng?: number | null;
          description?: string | null;
          created_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["distilleries"]["Insert"]>;
        Relationships: [];
      };
      bottlings: {
        Row: {
          id: string;
          distillery_id: string;
          name: string;
          name_kr: string | null;
          age_years: number | null;
          abv: number | null;
          vintage_year: number | null;
          bottling_year: number | null;
          cask_type: CaskType | null;
          bottler: BottlerKind;
          bottler_name: string | null;
          bottle_size_ml: number | null;
          total_bottles: number | null;
          label_image_url: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          distillery_id: string;
          name: string;
          name_kr?: string | null;
          age_years?: number | null;
          abv?: number | null;
          vintage_year?: number | null;
          bottling_year?: number | null;
          cask_type?: CaskType | null;
          bottler?: BottlerKind;
          bottler_name?: string | null;
          bottle_size_ml?: number | null;
          total_bottles?: number | null;
          label_image_url?: string | null;
          notes?: string | null;
          created_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["bottlings"]["Insert"]>;
        Relationships: [];
      };
      bottling_barcodes: {
        Row: {
          id: string;
          bottling_id: string;
          barcode: string;
          created_at: string;
        };
        Insert: {
          bottling_id: string;
          barcode: string;
        };
        Update: never;
        Relationships: [];
      };
      tasting_likes: {
        Row: {
          id: string;
          tasting_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          tasting_id: string;
          user_id: string;
        };
        Update: never;
        Relationships: [];
      };
      tasting_comments: {
        Row: {
          id: string;
          tasting_id: string;
          user_id: string;
          parent_id: string | null;
          body: string;
          hidden_at: string | null;
          hidden_by: string | null;
          hidden_reason: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          tasting_id: string;
          user_id: string;
          parent_id?: string | null;
          body: string;
        };
        Update: Partial<{ body: string }>;
        Relationships: [];
      };
      tastings: {
        Row: {
          id: string;
          user_id: string;
          bottling_id: string;
          tasted_at: string;
          score: number | null;
          notes: string | null;
          color: string | null;
          photos: string[];
          visibility: TastingVisibility;
          like_count: number;
          comment_count: number;
          tags: string[];
          created_at: string;
          updated_at: string;
          would_buy_again: boolean | null;
          value_for_money: number | null;
          recommended_for: string | null;
          purchase_price: number | null;
          purchase_currency: string | null;
          sweetness: number | null;
          smokiness: number | null;
          fruitiness: number | null;
          spiciness: number | null;
          smoothness: number | null;
          complexity: number | null;
          finish_length: number | null;
          hidden_at: string | null;
          hidden_by: string | null;
          hidden_reason: string | null;
        };
        Insert: {
          user_id: string;
          bottling_id: string;
          tasted_at?: string;
          score?: number | null;
          notes?: string | null;
          color?: string | null;
          photos?: string[];
          visibility?: TastingVisibility;
          tags?: string[];
          would_buy_again?: boolean | null;
          value_for_money?: number | null;
          recommended_for?: string | null;
          purchase_price?: number | null;
          purchase_currency?: string | null;
          sweetness?: number | null;
          smokiness?: number | null;
          fruitiness?: number | null;
          spiciness?: number | null;
          smoothness?: number | null;
          complexity?: number | null;
          finish_length?: number | null;
        };
        Update: Partial<Database["public"]["Tables"]["tastings"]["Insert"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          kind: "like" | "comment" | "follow";
          actor_id: string | null;
          target_table: string | null;
          target_id: string | null;
          payload: Json | null;
          read_at: string | null;
          sent_at: string | null;
          error: string | null;
          created_at: string;
        };
        Insert: never;
        Update: Partial<{ read_at: string | null }>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          expo_push_token: string;
          platform: "ios" | "android" | "web" | null;
          device_label: string | null;
          enabled: boolean;
          last_seen_at: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          expo_push_token: string;
          platform?: "ios" | "android" | "web" | null;
          device_label?: string | null;
          enabled?: boolean;
          last_seen_at?: string;
        };
        Update: Partial<{ enabled: boolean; last_seen_at: string; device_label: string | null }>;
        Relationships: [];
      };
      admin_actions: {
        Row: {
          id: string;
          admin_id: string;
          action: AdminActionType;
          target_table: string | null;
          target_id: string | null;
          related_report_id: string | null;
          reason: string | null;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          admin_id: string;
          action: AdminActionType;
          target_table?: string | null;
          target_id?: string | null;
          related_report_id?: string | null;
          reason?: string | null;
          metadata?: Json | null;
        };
        Update: never;
        Relationships: [];
      };
      reports: {
        Row: {
          id: string;
          reporter_id: string;
          target_table: ReportTarget;
          target_id: string;
          reason: ReportReason;
          body: string | null;
          status: ReportStatus;
          resolved_by: string | null;
          resolved_at: string | null;
          resolution_note: string | null;
          created_at: string;
        };
        Insert: {
          reporter_id: string;
          target_table: ReportTarget;
          target_id: string;
          reason: ReportReason;
          body?: string | null;
        };
        Update: Partial<{
          status: ReportStatus;
          resolved_by: string | null;
          resolved_at: string | null;
          resolution_note: string | null;
        }>;
        Relationships: [];
      };
      bottling_images: {
        Row: {
          id: string;
          bottling_id: string;
          storage_path: string;
          caption: string | null;
          sort_order: number;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          bottling_id: string;
          storage_path: string;
          caption?: string | null;
          sort_order?: number;
          uploaded_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["bottling_images"]["Insert"]>;
        Relationships: [];
      };
      price_records: {
        Row: {
          id: string;
          bottling_id: string;
          user_id: string | null;
          price: number | null;
          currency: string;
          source: PriceSource;
          source_url: string | null;
          place: string | null;
          recorded_at: string;
          created_at: string;
        };
        Insert: {
          bottling_id: string;
          user_id: string;
          price?: number | null;
          currency?: string;
          source?: PriceSource;
          source_url?: string | null;
          place?: string | null;
          recorded_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["price_records"]["Insert"]>;
        Relationships: [];
      };
      collection_shelves: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          theme: ShelfTheme;
          sort_order: number;
          is_public: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          name: string;
          theme?: ShelfTheme;
          sort_order?: number;
          is_public?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["collection_shelves"]["Insert"]>;
        Relationships: [];
      };
      collection_items: {
        Row: {
          id: string;
          user_id: string;
          bottling_id: string;
          status: CollectionStatus;
          quantity: number;
          purchase_price: number | null;
          purchase_currency: string | null;
          purchase_date: string | null;
          purchase_place: string | null;
          notes: string | null;
          cutout_url: string | null;
          shelf_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          bottling_id: string;
          status?: CollectionStatus;
          quantity?: number;
          purchase_price?: number | null;
          purchase_currency?: string | null;
          purchase_date?: string | null;
          purchase_place?: string | null;
          notes?: string | null;
          cutout_url?: string | null;
          shelf_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["collection_items"]["Insert"]>;
        Relationships: [];
      };
      // ── posts (모먼트) ──
      posts: {
        Row: {
          id: string;
          user_id: string;
          body: string | null;
          photos: string[];
          visibility: PostVisibility;
          bottling_id: string | null;
          location_name: string | null;
          like_count: number;
          comment_count: number;
          tags: string[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          body?: string | null;
          photos?: string[];
          visibility?: PostVisibility;
          bottling_id?: string | null;
          location_name?: string | null;
          tags?: string[];
        };
        Update: Partial<Database["public"]["Tables"]["posts"]["Insert"]>;
        Relationships: [];
      };
      post_likes: {
        Row: {
          id: string;
          post_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          post_id: string;
          user_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["post_likes"]["Insert"]>;
        Relationships: [];
      };
      post_comments: {
        Row: {
          id: string;
          post_id: string;
          user_id: string;
          parent_id: string | null;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          post_id: string;
          user_id: string;
          parent_id?: string | null;
          body: string;
        };
        Update: Partial<{ body: string }>;
        Relationships: [];
      };
      // ── bottling edit 이력 ──
      bottling_edits: {
        Row: {
          id: string;
          bottling_id: string;
          edited_by: string | null;
          edited_at: string;
          before: Json;
          like_count: number;
          report_count: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      bottling_edit_likes: {
        Row: {
          id: string;
          edit_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          edit_id: string;
          user_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["bottling_edit_likes"]["Insert"]>;
        Relationships: [];
      };
      bottling_edit_reports: {
        Row: {
          id: string;
          edit_id: string;
          user_id: string;
          reason: string | null;
          created_at: string;
        };
        Insert: {
          edit_id: string;
          user_id: string;
          reason?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["bottling_edit_reports"]["Insert"]>;
        Relationships: [];
      };
      // ── 커뮤니티 게시판 ──
      community_posts: {
        Row: {
          id: string;
          user_id: string;
          category: CommunityCategory;
          title: string;
          body: string;
          like_count: number;
          comment_count: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          category?: CommunityCategory;
          title: string;
          body: string;
        };
        Update: Partial<Database["public"]["Tables"]["community_posts"]["Insert"]>;
        Relationships: [];
      };
      community_post_comments: {
        Row: {
          id: string;
          post_id: string;
          user_id: string;
          body: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          post_id: string;
          user_id: string;
          body: string;
        };
        Update: Partial<{ body: string }>;
        Relationships: [];
      };
      community_post_likes: {
        Row: {
          id: string;
          post_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          post_id: string;
          user_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["community_post_likes"]["Insert"]>;
        Relationships: [];
      };
      // ── 유저 차단 ──
      user_blocks: {
        Row: {
          id: string;
          blocker_id: string;
          blocked_id: string;
          created_at: string;
        };
        Insert: {
          blocker_id: string;
          blocked_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_blocks"]["Insert"]>;
        Relationships: [];
      };
      // ── 뱃지 ──
      user_badges: {
        Row: {
          id: string;
          user_id: string;
          code: string;
          earned_at: string;
        };
        Insert: {
          user_id: string;
          code: string;
        };
        Update: Partial<Database["public"]["Tables"]["user_badges"]["Insert"]>;
        Relationships: [];
      };
      // ── AI 큐레이터 ──
      curator_messages: {
        Row: {
          id: string;
          user_id: string;
          role: "user" | "assistant";
          content: string;
          matches: Json | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          role: "user" | "assistant";
          content: string;
          matches?: Json | null;
        };
        Update: never;
        Relationships: [];
      };
      curator_usage: {
        Row: {
          id: number;
          user_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
        };
        Update: never;
        Relationships: [];
      };
      // ── 외부 데이터 ──
      distillery_auction_stats: {
        Row: {
          id: string;
          distillery_id: string;
          source: string;
          dt: string;
          winning_bid_mean: number | null;
          winning_bid_min: number | null;
          winning_bid_max: number | null;
          lots_count: number | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      bottling_external_reviews: {
        Row: {
          id: string;
          bottling_id: string;
          source: string;
          rating: number | null;
          rating_scale: number | null;
          source_url: string | null;
          image_url: string | null;
          body: string | null;
          fetched_at: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // ── 피드백 ──
      feedback: {
        Row: {
          id: string;
          user_id: string;
          category: "bug" | "suggestion" | "question" | "other";
          subject: string;
          body: string;
          status: FeedbackStatus;
          admin_note: string | null;
          app_version: string | null;
          platform: string | null;
          created_at: string;
          updated_at: string;
          resolved_at: string | null;
        };
        Insert: {
          user_id: string;
          category?: "bug" | "suggestion" | "question" | "other";
          subject: string;
          body: string;
          admin_note?: string | null;
          app_version?: string | null;
          platform?: string | null;
        };
        Update: Partial<{
          status: FeedbackStatus;
          admin_note: string | null;
          resolved_at: string | null;
        }>;
        Relationships: [];
      };
    };
    Views: {
      bottling_card_stats: {
        Row: {
          id: string;
          distillery_id: string;
          name: string;
          name_kr: string | null;
          age_years: number | null;
          abv: number | null;
          cask_type: CaskType | null;
          bottler: BottlerKind;
          label_image_url: string | null;
          created_at: string;
          distillery_name: string;
          distillery_name_kr: string | null;
          country: WhiskyCountry;
          region: string | null;
          distillery_status: DistilleryStatus;
          avg_score: number | null;
          tasting_count: number;
          avg_value_for_money: number | null;
          buy_again_pct: number | null;
          beginner_count: number;
          intermediate_count: number;
          expert_count: number;
          gift_count: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      trending_tastings: {
        Row: {
          id: string;
          bottling_id: string;
          user_id: string;
          score: number | null;
          tasted_at: string;
          like_count: number;
          comment_count: number;
          notes: string | null;
          visibility: TastingVisibility;
          recent_likes: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      top_reviewers: {
        Row: {
          id: string;
          username: string;
          display_name: string | null;
          avatar_url: string | null;
          follower_count: number;
          public_note_count: number;
          total_likes_received: number;
          avg_score: number | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      bottling_verdict_stats: {
        Row: {
          bottling_id: string;
          total_reviews: number;
          buy_again_responses: number;
          buy_again_yes: number;
          avg_value_for_money: number | null;
          recommended_for_counts: Json | null;
          avg_sweetness: number | null;
          avg_smokiness: number | null;
          avg_fruitiness: number | null;
          avg_spiciness: number | null;
          avg_smoothness: number | null;
          avg_complexity: number | null;
          avg_finish_length: number | null;
          median_price_krw: number | null;
          price_data_count: number | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      popular_distilleries: {
        Row: {
          id: string;
          name: string;
          name_kr: string | null;
          country: WhiskyCountry;
          region: string | null;
          status: DistilleryStatus;
          note_count: number;
          avg_score: number | null;
          bottling_count: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Functions: {
      // 2026-12-08 admin RPC 중앙화 (20261208200000_admin_rpc_centralized.sql)
      admin_hide_tasting: {
        Args: { p_tasting_id: string; p_reason?: string | null; p_report_id?: string | null };
        Returns: void;
      };
      admin_unhide_tasting: {
        Args: { p_tasting_id: string };
        Returns: void;
      };
      admin_hide_comment: {
        Args: { p_comment_id: string; p_reason?: string | null; p_report_id?: string | null };
        Returns: void;
      };
      admin_unhide_comment: {
        Args: { p_comment_id: string };
        Returns: void;
      };
      admin_suspend_user: {
        Args: { p_user_id: string; p_days: number; p_reason?: string | null; p_report_id?: string | null };
        Returns: void;
      };
      admin_unsuspend_user: {
        Args: { p_user_id: string };
        Returns: void;
      };
      admin_update_report_status: {
        Args: { p_report_id: string; p_status: ReportStatus; p_note?: string | null };
        Returns: void;
      };
      admin_update_feedback_status: {
        Args: { p_feedback_id: string; p_status: FeedbackStatus; p_admin_note?: string | null };
        Returns: void;
      };
      search_bottlings_fuzzy: {
        Args: { q: string; lim?: number };
        Returns: Array<{
          id: string;
          name: string;
          name_kr: string | null;
          age_years: number | null;
          abv: number | null;
          distillery_name: string | null;
          distillery_name_kr: string | null;
          country: WhiskyCountry;
          region: string | null;
          avg_score: number | null;
          tasting_count: number | null;
          match_score: number;
        }>;
      };
    };
    Enums: {
      distillery_status: DistilleryStatus;
      whisky_country: WhiskyCountry;
      bottler_kind: BottlerKind;
      cask_type: CaskType;
      collection_status: CollectionStatus;
      tasting_visibility: TastingVisibility;
      post_visibility: PostVisibility;
      community_category: CommunityCategory;
      feedback_status: FeedbackStatus;
    };
  };
}
