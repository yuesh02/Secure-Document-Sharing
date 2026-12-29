package com.secureprint.repository;
import com.secureprint.entity.User;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.*;
import com.secureprint.entity.*;
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    @org.springframework.data.jpa.repository.Query(value="SELECT id FROM sp_users WHERE id=:id FOR UPDATE",nativeQuery=true)
    Long lockUploadOwner(@org.springframework.data.repository.query.Param("id") Long id);
    @org.springframework.data.jpa.repository.Query(value="SELECT COUNT(*) FROM sp_erased_accounts WHERE user_id=:id",nativeQuery=true)
    int erased(Long id);
    boolean existsByEmailIgnoreCase(String email);
    Page<User> findByRoleAndStatus(Role role, UserStatus status, Pageable pageable);
    Page<User> findByRole(Role role, Pageable pageable);
    Page<User> findByStatus(UserStatus status, Pageable pageable);
    Page<User> findAllBy(Pageable pageable);
    long countByRole(Role role);
    long countByStatus(UserStatus status);
}
